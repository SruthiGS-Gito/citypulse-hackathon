"""CityPulse BFF (Backend-for-Frontend) — built for Brief #08.

Content (attractions, audio walk) comes from MongoDB, cached in Redis (cache-aside).
Live crowd levels come from Redis hashes written by the occupancy worker.
Passes and scans live in Postgres; each accepted scan also writes an outbox row that
Debezium (CDC) publishes to Redpanda.
"""

from __future__ import annotations

import hmac
import json
import logging
import time
import urllib.request
import uuid
from datetime import UTC, datetime
from typing import Annotated, Literal

import psycopg
import redis
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi import Path as PathParam
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field
from pymongo.errors import PyMongoError

from app import demo, metrics, prom, qr, reports, tickets, timeline
from app.clients import pg_conn, redis_client
from app.config import get_settings
from app.content import CACHE_KEY as CONTENT_CACHE_KEY
from app.content import AttractionContent, Walk, load_attractions, load_walk
from app.crowd import NO_DATA, CrowdReader, CrowdState
from app.geo import WALK_RADIUS_KM, day_trip_ids, haversine_km, within_radius
from app.history import History, read_history
from app.obs import RedactTokens, configure_logging, new_request_id, request_id
from app.ratelimit import (
    PASS_PER_HOLDER,
    PASS_PER_IP,
    REPORT_PER_IP,
    RUSH_PER_IP,
    SCAN_PER_GATE,
    SCAN_PER_IP,
    Bucket,
    RateLimiter,
)
from app.sources import REGISTRY as SOURCE_REGISTRY
from app.sources import SourceDisabled, get_source, parse_sources
from app.sources.simulator import SimulatorAdapter

# ---------- Logging: JSON lines with the request id; never log tokens ----------

configure_logging("citypulse")
for _name in ("", "uvicorn", "uvicorn.access", "uvicorn.error"):
    logging.getLogger(_name).addFilter(RedactTokens())
log = logging.getLogger("citypulse.api")

# ---------- Constants ----------

Level = Literal["green", "amber", "red"]
LEVEL_RANK: dict[str, int] = {"green": 1, "amber": 2, "red": 3}
UNKNOWN_RANK = 4  # no recent data sorts after every known level

INTEREST_OF_CATEGORY: dict[str, str] = {
    "museum": "Museums",
    "art gallery": "Museums",
    "science museum": "Museums",
    "planetarium": "Museums",
    "palace museum": "Heritage",
    "palace grounds": "Heritage",
    "zoo": "Outdoors",
    "beach": "Outdoors",
    "tourist village": "Outdoors",
}
Interest = Literal["Museums", "Heritage", "Outdoors"]
SLUG = r"^[a-z0-9-]{1,64}$"
GATE = r"^[a-z0-9-]{1,32}$"


def _rank(level: str | None) -> int:
    return LEVEL_RANK.get(level or "", UNKNOWN_RANK)


# ---------- Response models ----------


class AttractionOut(AttractionContent):
    crowd: CrowdState
    ratio: float | None = Field(description="occupancy / capacity (capacity ILLUSTRATIVE)")
    interest: Interest
    dayTrip: bool = Field(description="True if no other attraction is within 5 km")


class Suggestion(BaseModel):
    id: str
    name: str
    category: str
    level: Level
    distanceKm: float = Field(description="Straight-line, between ILLUSTRATIVE coordinates")


class PlanStop(BaseModel):
    order: int
    id: str
    name: str
    level: Level | None
    legKm: float = Field(description="Straight-line from previous stop (0 for the first)")


class Plan(BaseModel):
    hours: int
    interests: list[Interest]
    stops: list[PlanStop]
    totalKm: float
    note: str


class Health(BaseModel):
    status: Literal["ok"]


class Payment(BaseModel):
    ref: str
    amountPaise: int
    note: str = "Demo payment: no money moves."


class QrOut(BaseModel):
    token: str
    expiresAt: int = Field(description="epoch seconds")


class PassOut(BaseModel):
    passId: str
    attractionId: str
    slotStart: datetime
    slotEnd: datetime
    status: Literal["booked", "used", "cancelled"]
    payment: Payment


class PassCreated(PassOut):
    qr: QrOut


class ScanOut(BaseModel):
    result: Literal["admitted"]
    attractionId: str
    scannedAt: datetime
    serverMs: float = Field(description="Time spent inside the BFF for this scan")


class RushIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    attractionId: str = Field(pattern=SLUG)
    count: int = Field(ge=1, le=200)
    gateId: str = Field(default="sim-gate", pattern=GATE)


class RushOut(BaseModel):
    simulated: Literal[True] = True
    attractionId: str
    requested: int
    admitted: int
    serverMs: float
    note: str = (
        "Simulated entries: demo passes created and admitted through the same sign -> verify -> "
        "single-transaction scan path as real gates."
    )


# ---------- Request models ----------


class PassIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    attractionId: str = Field(pattern=SLUG)
    slotStart: AwareDatetime


class ScanIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(min_length=1, max_length=qr.MAX_TOKEN_LEN)
    gateId: str = Field(pattern=GATE)
    attractionId: str = Field(pattern=SLUG, description="The venue this gate belongs to")
    simulated: bool = False


# ---------- Dependencies (overridable in tests) ----------


def get_redis() -> redis.Redis:
    return redis_client()


def get_content(
    request: Request, r: Annotated[redis.Redis, Depends(get_redis)]
) -> tuple[AttractionContent, ...]:
    def note(status: str) -> None:
        request.state.content_cache = status

    return load_attractions(r, on_status=note)


def _cache_header(request: Request, response: Response) -> None:
    """X-Cache: HIT = content served from Redis, MISS = read from MongoDB, BYPASS = file mode."""
    response.headers["X-Cache"] = getattr(request.state, "content_cache", "BYPASS")


def get_crowd(r: Annotated[redis.Redis, Depends(get_redis)]) -> CrowdReader:
    return CrowdReader(r)


def get_limiter(r: Annotated[redis.Redis, Depends(get_redis)]) -> RateLimiter:
    return RateLimiter(r)


def get_reports(r: Annotated[redis.Redis, Depends(get_redis)]) -> reports.ReportStore:
    return reports.RedisReportStore(r)


def require_secrets() -> None:
    try:
        get_settings().require_secrets()
    except RuntimeError as e:
        log.error("server misconfigured: %s", e)
        raise HTTPException(503, {"code": "SERVER_MISCONFIGURED", "message": str(e)}) from None


Content = Annotated[tuple[AttractionContent, ...], Depends(get_content)]
Crowd = Annotated[CrowdReader, Depends(get_crowd)]
Limiter = Annotated[RateLimiter, Depends(get_limiter)]
Reports = Annotated[reports.ReportStore, Depends(get_reports)]
RedisDep = Annotated[redis.Redis, Depends(get_redis)]
HolderId = Annotated[uuid.UUID, Header(alias="X-Holder-Id")]
AttractionId = Annotated[str, PathParam(pattern=SLUG)]


def _limit(limiter: RateLimiter, bucket: Bucket, subject: str) -> None:
    try:
        allowed, retry = limiter.take(bucket, subject)
    except redis.RedisError:
        # Fail closed on protected endpoints: no limiter, no service.
        raise HTTPException(
            503, {"code": "RATE_LIMIT_UNAVAILABLE", "message": "Try again shortly"}
        ) from None
    if not allowed:
        raise HTTPException(
            429,
            {"code": "RATE_LIMITED", "message": "Too many requests"},
            headers={"Retry-After": str(retry)},
        )


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


# ---------- Helpers ----------


def _enrich(content: tuple[AttractionContent, ...], crowd: CrowdReader) -> list[AttractionOut]:
    trips = day_trip_ids([(a.id, a.location.lat, a.location.lng) for a in content])
    states = crowd.states(a.id for a in content)
    out = []
    for a in content:
        state = states.get(a.id, NO_DATA)
        out.append(
            AttractionOut(
                **a.model_dump(),
                crowd=state,
                ratio=None if state.occupancy is None else round(state.occupancy / a.capacity, 3),
                interest=INTEREST_OF_CATEGORY.get(a.category, "Outdoors"),  # type: ignore[arg-type]
                dayTrip=a.id in trips,
            )
        )
    return out


def _find(items: list[AttractionOut], attraction_id: str) -> AttractionOut:
    for a in items:
        if a.id == attraction_id:
            return a
    raise HTTPException(404, {"code": "NOT_FOUND", "message": "Unknown attraction"})


def _km(a: AttractionOut, b: AttractionOut) -> float:
    return haversine_km(a.location.lat, a.location.lng, b.location.lat, b.location.lng)


def _pass_out(row: tickets.PassRow) -> dict:
    return {
        "passId": row.id,
        "attractionId": row.attraction_id,
        "slotStart": row.slot_start,
        "slotEnd": row.slot_end,
        "status": row.status,
        "payment": Payment(ref=row.payment_ref, amountPaise=row.amount_paise),
    }


def _issue_qr(row: tickets.PassRow) -> QrOut:
    s = get_settings()
    token, exp = qr.sign(
        s.qr_signing_secret.get_secret_value().encode(),
        pass_id=row.id,
        attraction_id=row.attraction_id,
        slot_start=int(row.slot_start.timestamp()),
        slot_end=int(row.slot_end.timestamp()),
        ttl_seconds=s.qr_ttl_seconds,
    )
    return QrOut(token=token, expiresAt=exp)


# ---------- App ----------

app = FastAPI(title="CityPulse BFF", version="0.3.0")

_origins = get_settings().cors_origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in _origins.split(",") if o.strip()],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-Holder-Id", "X-Gate-Key"],
    expose_headers=[
        "X-Cache",
        "X-Response-Ms",
        "X-Request-Id",
    ],  # so the browser app can read the cache proof
)


@app.middleware("http")
async def correlation_id(request: Request, call_next):
    """X-Request-Id on every response; the same id is on every log line of this request."""
    rid = new_request_id()
    token = request_id.set(rid)
    try:
        response = await call_next(request)
    finally:
        request_id.reset(token)
    response.headers["X-Request-Id"] = rid
    return response


@app.middleware("http")
async def response_time_header(request: Request, call_next):
    """X-Response-Ms on the attraction (content + crowd) endpoints: server time, in ms."""
    t0 = time.perf_counter()
    response = await call_next(request)
    if request.url.path.startswith("/api/v1/attractions"):
        response.headers["X-Response-Ms"] = f"{(time.perf_counter() - t0) * 1000:.1f}"
    return response


def _error(status: int, code: str, message: str, **extra) -> JSONResponse:
    return JSONResponse(
        status_code=status, content={"error": {"code": code, "message": message, **extra}}
    )


@app.exception_handler(HTTPException)
async def _http_error(_: Request, exc: HTTPException) -> JSONResponse:
    if isinstance(exc.detail, dict):
        resp = JSONResponse(status_code=exc.status_code, content={"error": exc.detail})
    else:
        resp = _error(exc.status_code, "HTTP_ERROR", str(exc.detail))
    for k, v in (exc.headers or {}).items():
        resp.headers[k] = v
    return resp


@app.exception_handler(RequestValidationError)
async def _validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    # Field locations and messages only: never echo the input (it may hold a token).
    fields = [{"loc": list(e.get("loc", ())), "msg": e.get("msg", "")} for e in exc.errors()]
    return _error(422, "VALIDATION_ERROR", "Request is not valid", fields=fields)


@app.exception_handler(tickets.Rejected)
async def _rejected(_: Request, exc: tickets.Rejected) -> JSONResponse:
    return _error(exc.status, exc.code, exc.message)


@app.exception_handler(psycopg.OperationalError)
async def _db_down(_: Request, __: Exception) -> JSONResponse:
    log.error("postgres unavailable")
    return _error(503, "DB_UNAVAILABLE", "Ticket service unavailable, try again shortly")


@app.exception_handler(PyMongoError)
async def _mongo_down(_: Request, __: Exception) -> JSONResponse:
    log.error("mongodb unavailable")
    return _error(503, "CONTENT_UNAVAILABLE", "Content service unavailable, try again shortly")


@app.get("/health", response_model=Health)
def health() -> Health:
    return Health(status="ok")


# ----- Crowd & content -----


@app.get("/api/v1/attractions", response_model=list[AttractionOut])
def list_attractions(
    request: Request, response: Response, content: Content, crowd: Crowd
) -> list[AttractionOut]:
    out = _enrich(content, crowd)
    _cache_header(request, response)
    return out


@app.get("/api/v1/attractions/{attraction_id}", response_model=AttractionOut)
def get_attraction(
    attraction_id: AttractionId,
    request: Request,
    response: Response,
    content: Content,
    crowd: Crowd,
) -> AttractionOut:
    out = _find(_enrich(content, crowd), attraction_id)
    _cache_header(request, response)
    return out


class PlaceAtOut(BaseModel):
    attractionId: str
    level: Level | None
    percent: float | None
    expected: int | None
    at: datetime | None
    booked: int
    usual: float


class CrowdAtOut(BaseModel):
    when: str
    kind: Literal["past", "forecast"]
    at: datetime
    label: str
    why: str
    places: list[PlaceAtOut]


@app.get("/api/v1/crowd/at", response_model=CrowdAtOut)
def crowd_at(
    content: Content,
    when: Annotated[Literal["earlier", "+1h", "+2h", "+3h"], Query()],
) -> CrowdAtOut:
    """Crowd levels at another time: "earlier" from stored scans, +1..3 h forecast from
    booked passes plus simulated history (app/timeline.py). "Now" is /api/v1/attractions."""
    caps = {a.id: a.capacity for a in content}
    try:
        with pg_conn() as conn:
            tl = timeline.crowd_at(conn, caps, when)
    except psycopg.Error:
        raise HTTPException(
            503, {"code": "HISTORY_UNAVAILABLE", "message": "Stored history is unavailable"}
        ) from None
    return CrowdAtOut(
        when=tl.when,
        kind=tl.kind,
        at=tl.at,
        label=tl.label,
        why=tl.why,
        places=[
            PlaceAtOut(
                attractionId=p.attraction_id,
                level=p.level,  # type: ignore[arg-type]
                percent=p.percent,
                expected=p.expected,
                at=p.at,
                booked=p.booked,
                usual=p.usual,
            )
            for p in tl.places
        ],
    )


@app.get("/api/v1/attractions/{attraction_id}/suggestions", response_model=list[Suggestion])
def suggestions(
    attraction_id: AttractionId,
    content: Content,
    crowd: Crowd,
    radius_km: Annotated[float, Query(alias="radiusKm", gt=0, le=WALK_RADIUS_KM)] = WALK_RADIUS_KM,
) -> list[Suggestion]:
    """Quieter places within radius_km (max 5) of this one. Day-trip items are never suggested.
    Only places with a known, recent level are compared; with no data we suggest nothing."""
    items = _enrich(content, crowd)
    origin = _find(items, attraction_id)
    if origin.dayTrip or origin.crowd.level is None:
        return []
    others = {a.id: a for a in items if a.id != origin.id and not a.dayTrip and a.crowd.level}
    near = within_radius(
        (origin.location.lat, origin.location.lng),
        [(a.id, a.location.lat, a.location.lng) for a in others.values()],
        radius_km,
    )
    origin_rank = _rank(origin.crowd.level)
    result = [
        Suggestion(
            id=cid,
            name=others[cid].name,
            category=others[cid].category,
            level=others[cid].crowd.level,  # type: ignore[arg-type]
            distanceKm=round(dist, 2),
        )
        for cid, dist in near
        if _rank(others[cid].crowd.level) < origin_rank
    ]
    result.sort(key=lambda s: (_rank(s.level), s.distanceKm))
    return result


@app.get("/api/v1/attractions/{attraction_id}/history", response_model=History)
def attraction_history(
    attraction_id: AttractionId, response: Response, content: Content, crowd: Crowd, r: RedisDep
) -> History:
    """Stored crowd samples (last 60 min), the 10 most recent entry times with the level at
    that moment, and a trend label. Real stored values only.
    X-Cache here: HIT = a fresh crowd value is in Redis, MISS = none (no recent data)."""
    if not any(a.id == attraction_id for a in content):
        raise HTTPException(404, {"code": "NOT_FOUND", "message": "Unknown attraction"})
    fresh = crowd.states([attraction_id])[attraction_id].status != "NO_RECENT_DATA"
    response.headers["X-Cache"] = "HIT" if fresh else "MISS"
    try:
        return read_history(r, attraction_id, int(time.time() * 1000))
    except redis.RedisError:
        raise HTTPException(
            503, {"code": "CACHE_UNAVAILABLE", "message": "Crowd history unavailable"}
        ) from None


@app.get("/api/v1/plan", response_model=Plan)
def plan(
    content: Content,
    crowd: Crowd,
    hours: Annotated[int, Query(ge=1, le=6)] = 3,
    interests: Annotated[list[Interest] | None, Query()] = None,
) -> Plan:
    """Greedy calm route: start at the quietest matching place, then repeatedly hop to the
    quietest (then nearest) unvisited place within 5 km of the CURRENT stop.
    Places with no recent data sort after known levels. Day-trip items are excluded."""
    wanted = set(interests or ["Museums", "Heritage", "Outdoors"])
    pool = [a for a in _enrich(content, crowd) if not a.dayTrip and a.interest in wanted]
    pool.sort(key=lambda a: (_rank(a.crowd.level), a.ratio if a.ratio is not None else 1.0, a.id))
    max_stops = max(2, int(hours / 1.2))

    stops: list[PlanStop] = []
    total = 0.0
    if pool:
        current = pool[0]
        visited = {current.id}
        stops.append(
            PlanStop(order=1, id=current.id, name=current.name, level=current.crowd.level, legKm=0)
        )
        while len(stops) < max_stops:
            options = [
                (a, _km(current, a))
                for a in pool
                if a.id not in visited and _km(current, a) <= WALK_RADIUS_KM
            ]
            if not options:
                break
            nxt, leg = min(options, key=lambda o: (_rank(o[0].crowd.level), o[1]))
            visited.add(nxt.id)
            total += leg
            stops.append(
                PlanStop(
                    order=len(stops) + 1,
                    id=nxt.id,
                    name=nxt.name,
                    level=nxt.crowd.level,
                    legKm=round(leg, 2),
                )
            )
            current = nxt

    return Plan(
        hours=hours,
        interests=sorted(wanted),  # type: ignore[arg-type]
        stops=stops,
        totalKm=round(total, 2),
        note="Straight-line distances between ILLUSTRATIVE coordinates. Crowd levels come from "
        "gate scans (labelled SIMULATED when the simulator produced them).",
    )


@app.get("/api/v1/walks/{walk_id}", response_model=Walk)
def get_walk(
    walk_id: Annotated[str, PathParam(pattern=SLUG)],
    lang: Annotated[Literal["en", "ml", "hi"], Query()] = "en",
) -> Walk:
    walk = load_walk(walk_id, lang)
    if walk is None:
        raise HTTPException(404, {"code": "NOT_FOUND", "message": "Unknown walk"})
    return walk


# ----- Wallet: passes -----


@app.post(
    "/api/v1/passes",
    response_model=PassCreated,
    status_code=201,
    dependencies=[Depends(require_secrets)],
)
def create_pass(
    body: PassIn, holder: HolderId, request: Request, content: Content, limiter: Limiter
) -> PassCreated:
    _limit(limiter, PASS_PER_IP, _client_ip(request))
    _limit(limiter, PASS_PER_HOLDER, str(holder))
    if not any(a.id == body.attractionId for a in content):
        raise HTTPException(404, {"code": "NOT_FOUND", "message": "Unknown attraction"})
    start, end = tickets.validate_slot(body.slotStart, datetime.now(UTC))
    with pg_conn() as conn:
        row = tickets.create_pass(conn, str(holder), body.attractionId, start, end)
    log.info("pass created attraction=%s slot=%s", row.attraction_id, row.slot_start.isoformat())
    return PassCreated(**_pass_out(row), qr=_issue_qr(row))


@app.get("/api/v1/passes", response_model=list[PassOut])
def my_passes(holder: HolderId) -> list[PassOut]:
    with pg_conn() as conn:
        return [PassOut(**_pass_out(r)) for r in tickets.list_passes(conn, str(holder))]


@app.get(
    "/api/v1/passes/{pass_id}/qr",
    response_model=QrOut,
    dependencies=[Depends(require_secrets)],
)
def refresh_qr(pass_id: uuid.UUID, holder: HolderId, request: Request, limiter: Limiter) -> QrOut:
    """The app calls this every ~30 s; each token lives 60 s, so a screenshot goes stale."""
    _limit(limiter, PASS_PER_IP, _client_ip(request))
    with pg_conn() as conn:
        row = tickets.get_pass(conn, str(pass_id), str(holder))
    if row is None:  # also when the holder doesn't own it: don't reveal that it exists
        raise HTTPException(404, {"code": "PASS_NOT_FOUND", "message": "No such pass"})
    if row.status != "booked":
        code = "ALREADY_USED" if row.status == "used" else "PASS_CANCELLED"
        raise HTTPException(409, {"code": code, "message": f"Pass is {row.status}"})
    if row.slot_end <= datetime.now(UTC):
        raise HTTPException(409, {"code": "PASS_EXPIRED", "message": "This slot has ended"})
    return _issue_qr(row)


# ----- Gate: scans -----


@app.post("/api/v1/scans", response_model=ScanOut, dependencies=[Depends(require_secrets)])
def scan(
    body: ScanIn,
    request: Request,
    limiter: Limiter,
    r: RedisDep,
    x_gate_key: Annotated[str, Header(alias="X-Gate-Key", max_length=256)],
) -> ScanOut:
    """Validate a QR token at a gate. Each rejection has its own reason code."""
    t0 = time.perf_counter()
    _limit(limiter, SCAN_PER_IP, _client_ip(request))  # before auth: slows key guessing
    _check_gate_key(x_gate_key)
    _limit(limiter, SCAN_PER_GATE, body.gateId)
    _slow_gate_delay(r)  # demo only; inside the timed section, so it shows in the latency
    try:
        out = _validate_and_admit(body, t0)
    except tickets.Rejected as e:
        ms = round((time.perf_counter() - t0) * 1000, 1)
        metrics.record_scan(r, accepted=False, code=e.code, ms=ms)
        raise
    metrics.record_scan(r, accepted=True, code=None, ms=out.serverMs)
    return out


def _slow_gate_delay(r: redis.Redis) -> None:
    """Demo "slow gate": while demo:slow_gate exists (TTL 15 min), add 200 ms per validation."""
    if not get_settings().demo_tools:
        return
    try:
        slow = r.exists(metrics.SLOW_GATE)
    except redis.RedisError:
        return
    if slow:
        time.sleep(metrics.SLOW_GATE_DELAY_S)


def _validate_and_admit(body: ScanIn, t0: float) -> ScanOut:
    s = get_settings()

    try:
        claims = qr.verify(s.qr_signing_secret.get_secret_value().encode(), body.token)
    except qr.TokenError as e:
        messages = {
            "TOKEN_MALFORMED": "Token is not readable",
            "TOKEN_TAMPERED": "Token signature is invalid",
            "TOKEN_EXPIRED": "Token has expired; refresh the QR code",
        }
        log.info("scan rejected code=%s gate=%s", e.code, body.gateId)
        raise tickets.Rejected(e.code, 422, messages[e.code]) from None

    if claims.aid != body.attractionId:
        log.info("scan rejected code=WRONG_VENUE gate=%s", body.gateId)
        raise tickets.Rejected("WRONG_VENUE", 422, "This pass is for a different attraction")
    now = datetime.now(UTC)
    if not tickets.in_entry_window(claims, int(now.timestamp())):
        log.info("scan rejected code=OUTSIDE_SLOT gate=%s", body.gateId)
        raise tickets.Rejected("OUTSIDE_SLOT", 422, "Outside this pass's entry time")

    with pg_conn() as conn:
        try:
            adm = tickets.admit(
                conn,
                claims,
                gate_id=body.gateId,
                source="simulated" if body.simulated else "gate_scan",
                now=now,
            )
        except tickets.Rejected as e:
            log.info("scan rejected code=%s gate=%s", e.code, body.gateId)
            raise
    log.info("scan admitted attraction=%s gate=%s", adm.attraction_id, body.gateId)
    return ScanOut(
        result="admitted",
        attractionId=adm.attraction_id,
        scannedAt=adm.scanned_at,
        serverMs=round((time.perf_counter() - t0) * 1000, 1),
    )


def _check_gate_key(given: str) -> None:
    expected = get_settings().gate_api_key.get_secret_value().encode()
    if not hmac.compare_digest(given.encode(), expected):
        raise HTTPException(401, {"code": "GATE_UNAUTHORIZED", "message": "Unknown gate"})


# ----- Demo tools -----


def _admit_simulated(
    attraction_id: str, count: int, gate_id: str, r: redis.Redis | None = None
) -> int:
    """Simulated entries come from the simulator source adapter (app/sources), and only
    while CROWD_SOURCES enables it."""
    try:
        sim = get_source(get_settings().crowd_sources, "simulator")
    except SourceDisabled:
        raise HTTPException(
            409, {"code": "SOURCE_DISABLED", "message": "The simulator source is not enabled"}
        ) from None
    if isinstance(sim, SimulatorAdapter):
        sim = SimulatorAdapter(before_each=_slow_gate_delay)
    return sim.ingest(attraction_id, count, gate_id=gate_id, redis_client=r)


def _demo_guard(request: Request, limiter: RateLimiter, x_gate_key: str) -> None:
    if not get_settings().demo_tools:
        raise HTTPException(404, {"code": "NOT_FOUND", "message": "Demo tools are off"})
    _limit(limiter, RUSH_PER_IP, _client_ip(request))
    _check_gate_key(x_gate_key)


@app.post("/api/v1/demo/rush", response_model=RushOut, dependencies=[Depends(require_secrets)])
def simulate_rush(
    body: RushIn,
    request: Request,
    content: Content,
    limiter: Limiter,
    r: RedisDep,
    x_gate_key: Annotated[str, Header(alias="X-Gate-Key", max_length=256)],
) -> RushOut:
    """Demo only: create `count` simulated passes for the current slot and admit each one
    through the real path (sign token, verify it, check venue + slot, one-transaction scan
    with outbox row). Every event is flagged simulated=true. Needs the gate key."""
    if not get_settings().demo_tools:
        raise HTTPException(404, {"code": "NOT_FOUND", "message": "Demo tools are off"})
    t0 = time.perf_counter()
    _limit(limiter, RUSH_PER_IP, _client_ip(request))
    _check_gate_key(x_gate_key)
    if not any(a.id == body.attractionId for a in content):
        raise HTTPException(404, {"code": "NOT_FOUND", "message": "Unknown attraction"})

    admitted = _admit_simulated(body.attractionId, body.count, body.gateId, r)
    metrics.record_simulated(r, admitted)
    log.info("demo rush attraction=%s admitted=%d (simulated)", body.attractionId, admitted)
    return RushOut(
        attractionId=body.attractionId,
        requested=body.count,
        admitted=admitted,
        serverMs=round((time.perf_counter() - t0) * 1000, 1),
    )


class ResetOut(BaseModel):
    simulated: Literal[True] = True
    deletedKeys: int
    note: str


@app.post("/api/v1/demo/reset", response_model=ResetOut, dependencies=[Depends(require_secrets)])
def demo_reset(
    request: Request,
    limiter: Limiter,
    r: RedisDep,
    x_gate_key: Annotated[str, Header(alias="X-Gate-Key", max_length=256)],
) -> ResetOut:
    """Demo only: clear derived crowd state in Redis for a clean start (see app/demo.py)."""
    _demo_guard(request, limiter, x_gate_key)
    try:
        n = demo.reset_keys(r)
    except redis.RedisError as exc:
        raise HTTPException(
            503, {"code": "CACHE_UNAVAILABLE", "message": "Redis unavailable"}
        ) from exc
    log.info("demo reset deleted_keys=%d", n)
    return ResetOut(
        deletedKeys=n,
        note="Crowd levels, windows, history and scan counters cleared. Postgres rows kept.",
    )


class ScenarioPlaceOut(BaseModel):
    attractionId: str
    target: Literal["green", "amber", "red"]
    requested: int
    admitted: int


class ScenarioOut(BaseModel):
    simulated: Literal[True] = True
    deletedKeys: int
    places: list[ScenarioPlaceOut]
    serverMs: float


@app.post(
    "/api/v1/demo/scenario", response_model=ScenarioOut, dependencies=[Depends(require_secrets)]
)
def demo_scenario(
    request: Request,
    content: Content,
    limiter: Limiter,
    r: RedisDep,
    x_gate_key: Annotated[str, Header(alias="X-Gate-Key", max_length=256)],
) -> ScenarioOut:
    """Demo only: reset, then admit simulated entries so 4 places read Low, Moderate and High
    (through the real scan path and CDC). Every other place stays at no recent data."""
    _demo_guard(request, limiter, x_gate_key)
    plan = demo.scenario_plan({a.id: a.capacity for a in content})
    if not plan:
        raise HTTPException(404, {"code": "NOT_FOUND", "message": "Scenario places not in content"})
    t0 = time.perf_counter()
    try:
        deleted = demo.reset_keys(r)
    except redis.RedisError as exc:
        raise HTTPException(
            503, {"code": "CACHE_UNAVAILABLE", "message": "Redis unavailable"}
        ) from exc
    places = []
    for aid, target, count in plan:
        admitted = _admit_simulated(aid, count, "sim-scenario")
        metrics.record_simulated(r, admitted)
        places.append(
            ScenarioPlaceOut(attractionId=aid, target=target, requested=count, admitted=admitted)
        )
    log.info("demo scenario places=%d (simulated)", len(places))
    return ScenarioOut(
        deletedKeys=deleted, places=places, serverMs=round((time.perf_counter() - t0) * 1000, 1)
    )


class SlowGateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    on: bool


class SlowGateOut(BaseModel):
    demo: Literal[True] = True
    on: bool
    expiresInSeconds: int | None
    delayMs: int = int(metrics.SLOW_GATE_DELAY_S * 1000)


@app.post(
    "/api/v1/demo/slow-gate", response_model=SlowGateOut, dependencies=[Depends(require_secrets)]
)
def demo_slow_gate(
    body: SlowGateIn,
    request: Request,
    limiter: Limiter,
    r: RedisDep,
    x_gate_key: Annotated[str, Header(alias="X-Gate-Key", max_length=256)],
) -> SlowGateOut:
    """Demo only: add 200 ms to every scan validation (switches itself off after 15 min),
    so the scan-latency alert can be shown firing. on=false restores normal speed."""
    _demo_guard(request, limiter, x_gate_key)
    try:
        ttl = metrics.set_slow_gate(r, body.on)
    except redis.RedisError as exc:
        raise HTTPException(
            503, {"code": "CACHE_UNAVAILABLE", "message": "Redis unavailable"}
        ) from exc
    log.info("demo slow gate %s", "on" if body.on else "off")
    return SlowGateOut(on=body.on, expiresInSeconds=ttl)


class CacheEvictOut(BaseModel):
    demo: Literal[True] = True
    evicted: bool


@app.post(
    "/api/v1/demo/cache/evict",
    response_model=CacheEvictOut,
    dependencies=[Depends(require_secrets)],
)
def demo_cache_evict(
    request: Request,
    limiter: Limiter,
    r: RedisDep,
    x_gate_key: Annotated[str, Header(alias="X-Gate-Key", max_length=256)],
) -> CacheEvictOut:
    """Demo only: drop the cached attraction content, so the next read is a real MISS (Mongo)."""
    _demo_guard(request, limiter, x_gate_key)
    try:
        n = r.delete(CONTENT_CACHE_KEY)
    except redis.RedisError as exc:
        raise HTTPException(
            503, {"code": "CACHE_UNAVAILABLE", "message": "Redis unavailable"}
        ) from exc
    return CacheEvictOut(evicted=bool(n))


class SourceOut(BaseModel):
    name: str
    eventSource: str
    enabled: bool
    implemented: bool
    labelledSimulated: bool


class SourcesOut(BaseModel):
    sources: list[SourceOut]
    simulatedActive: bool = Field(description="True if any enabled source is labelled simulated")


@app.get("/api/v1/sources", response_model=SourcesOut)
def list_sources() -> SourcesOut:
    """Which crowd-data sources exist and which CROWD_SOURCES enables. The app derives its
    "Simulated data" label from this and from each place's crowd.sources."""
    enabled = set(parse_sources(get_settings().crowd_sources))
    out = [
        SourceOut(
            name=name,
            eventSource=cls.event_source,
            enabled=name in enabled,
            implemented=name == "simulator",
            labelledSimulated=cls.labelled_simulated,
        )
        for name, cls in SOURCE_REGISTRY.items()
    ]
    return SourcesOut(
        sources=out, simulatedActive=any(o.enabled and o.labelledSimulated for o in out)
    )


# ----- Crowd reports from visitors (D19 / D36) -----


class ReportIn(BaseModel):
    """One word only. extra="forbid": a photo, location or client time is rejected, never kept."""

    model_config = ConfigDict(extra="forbid")
    level: reports.ReportWord


class ReportOut(BaseModel):
    reportId: str
    word: reports.ReportWord
    level: Level
    receivedAt: str = Field(description="Server time when the report arrived (UTC)")
    expiresAt: str = Field(description="receivedAt + 45 minutes")
    source: Literal["visitor_report"]


class ReportsOut(BaseModel):
    attractionId: str
    count: int
    summary: Level | None = Field(description="Most common recent level; tie -> busier")
    latestAt: str | None
    reports: list[ReportOut]
    expiryMinutes: int = reports.EXPIRY_S // 60
    note: str = "Visitor reports, shown next to gate scans, not mixed into the crowd level."


def _iso(epoch: float) -> str:
    return datetime.fromtimestamp(epoch, UTC).isoformat().replace("+00:00", "Z")


def _report_out(r: reports.Report) -> ReportOut:
    return ReportOut(
        reportId=r.reportId,
        word=r.word,  # type: ignore[arg-type]
        level=r.level,  # type: ignore[arg-type]
        receivedAt=_iso(r.receivedAt),
        expiresAt=_iso(r.expiresAt),
        source="visitor_report",
    )


def _known(content: tuple[AttractionContent, ...], attraction_id: str) -> None:
    if not any(a.id == attraction_id for a in content):
        raise HTTPException(404, {"code": "NOT_FOUND", "message": "Unknown attraction"})


@app.post(
    "/api/v1/attractions/{attraction_id}/crowd-reports",
    response_model=ReportOut,
    status_code=201,
    dependencies=[Depends(require_secrets)],
)
def create_report(
    attraction_id: AttractionId,
    body: ReportIn,
    holder: HolderId,
    request: Request,
    content: Content,
    limiter: Limiter,
    store: Reports,
) -> ReportOut:
    _limit(limiter, REPORT_PER_IP, _client_ip(request))
    _known(content, attraction_id)
    secret = get_settings().qr_signing_secret.get_secret_value().encode()
    try:
        first = store.claim(
            reports.visitor_key(str(holder), attraction_id, secret),
            reports.PER_VISITOR_WINDOW_S,
        )
        if not first:
            raise HTTPException(
                429,
                {
                    "code": "ALREADY_REPORTED",
                    "message": "You can report this place once every 30 minutes",
                },
                headers={"Retry-After": str(reports.PER_VISITOR_WINDOW_S)},
            )
        report = reports.make_report(body.level)
        store.add(attraction_id, report)
    except redis.RedisError:
        raise HTTPException(
            503, {"code": "REPORTS_UNAVAILABLE", "message": "Try again shortly"}
        ) from None
    log.info("crowd report attraction=%s level=%s", attraction_id, report.level)
    return _report_out(report)


@app.get("/api/v1/attractions/{attraction_id}/crowd-reports", response_model=ReportsOut)
def list_reports(attraction_id: AttractionId, content: Content, store: Reports) -> ReportsOut:
    _known(content, attraction_id)
    try:
        recent = store.recent(attraction_id, time.time())
    except redis.RedisError:
        raise HTTPException(
            503, {"code": "REPORTS_UNAVAILABLE", "message": "Try again shortly"}
        ) from None
    return ReportsOut(
        attractionId=attraction_id,
        count=len(recent),
        summary=reports.summarise(recent),  # type: ignore[arg-type]
        latestAt=_iso(recent[0].receivedAt) if recent else None,
        reports=[_report_out(r) for r in recent[:20]],
    )


# ----- Monitoring -----


@app.get("/metrics", include_in_schema=False)
def prometheus_metrics(content: Content, crowd: Crowd, r: RedisDep) -> Response:
    """Prometheus scrape target. Counts only. On a real deployment this sits behind the
    internal network or auth; here it is local-only."""
    try:
        body = prom.render(r, crowd.states([a.id for a in content], record=False))
    except redis.RedisError:
        return Response("redis unavailable\n", status_code=503, media_type="text/plain")
    return Response(body, media_type=prom.CONTENT_TYPE)


class AlertOut(BaseModel):
    name: str
    state: Literal["inactive", "pending", "firing"]
    summary: str
    activeSince: str | None
    value: str | None


class AlertsOut(BaseModel):
    prometheus: Literal["up", "unreachable"]
    alerts: list[AlertOut]
    checkedAt: str


def _prometheus_rules(base: str) -> list[dict]:
    url = base.rstrip("/") + "/api/v1/rules?type=alert"
    if not url.startswith(("http://", "https://")):  # no file:// or custom schemes
        raise ValueError("PROMETHEUS_URL must be http(s)")
    # The URL comes from settings (never from a request) and the scheme is checked above.
    with urllib.request.urlopen(url, timeout=2) as res:  # nosec B310  # noqa: S310
        data = json.loads(res.read().decode("utf-8"))
    return [rule for g in data["data"]["groups"] for rule in g["rules"]]


@app.get("/api/v1/system/alerts", response_model=AlertsOut)
def system_alerts() -> AlertsOut:
    """Alert rules and their live state, straight from Prometheus (demo screen)."""
    if not get_settings().demo_tools:
        raise HTTPException(404, {"code": "NOT_FOUND", "message": "Demo tools are off"})
    base = get_settings().prometheus_url
    if not base.startswith(("http://", "https://")):
        raise HTTPException(
            503, {"code": "MISCONFIGURED", "message": "PROMETHEUS_URL must be http(s)"}
        )
    now = datetime.now(UTC).isoformat()
    try:
        rules = _prometheus_rules(base)
    except (OSError, ValueError, KeyError):
        return AlertsOut(prometheus="unreachable", alerts=[], checkedAt=now)
    out = []
    for rule in rules:
        active = rule.get("alerts") or []
        out.append(
            AlertOut(
                name=str(rule.get("name", "")),
                state=rule.get("state", "inactive"),
                summary=str((rule.get("annotations") or {}).get("summary", "")),
                activeSince=active[0].get("activeAt") if active else None,
                value=active[0].get("value") if active else None,
            )
        )
    return AlertsOut(prometheus="up", alerts=out, checkedAt=now)


# ----- Demo tools: system intelligence -----


class LatencyOut(BaseModel):
    p50: float | None
    p95: float | None
    samples: int


class ScanStatsOut(BaseModel):
    total: int
    accepted: int
    rejected: int
    simulatedAccepted: int
    byReason: dict[str, int]
    latency: LatencyOut


class StoredScansOut(BaseModel):
    total: int
    simulated: int


class CacheStatOut(BaseModel):
    hit: int
    miss: int
    ratio: float | None


class PipelineOut(BaseModel):
    lastMs: float | None
    lastAt: int | None
    p50: float | None
    p95: float | None
    samples: int
    simulatedShare: float | None


class SystemOut(BaseModel):
    simulated: Literal[True] = True
    scans: ScanStatsOut | None
    stored: StoredScansOut | None
    cache: dict[str, CacheStatOut] | None = None
    pipeline: PipelineOut | None = None
    slowGateSecondsLeft: int | None = None
    generatedAt: int
    note: str = (
        "Counters are kept in Redis since it last started; stored = rows in Postgres scans. "
        "Traffic is mostly simulated."
    )


@app.get("/api/v1/system/metrics", response_model=SystemOut)
def system_metrics(r: RedisDep) -> SystemOut:
    """Demo tools only. Real counters; a part that can't be read comes back null."""
    if not get_settings().demo_tools:
        raise HTTPException(404, {"code": "NOT_FOUND", "message": "Demo tools are off"})
    try:
        scans = ScanStatsOut(**metrics.read(r))
    except redis.RedisError:
        scans = None
    try:
        with pg_conn() as conn:
            row = conn.execute(
                "SELECT count(*), count(*) FILTER (WHERE simulated) FROM scans"
            ).fetchone()
        stored = StoredScansOut(total=row[0], simulated=row[1]) if row else None
    except psycopg.Error:
        stored = None
    try:
        cache = {k: CacheStatOut(**v) for k, v in metrics.read_cache(r).items()}
        pipeline = PipelineOut(**metrics.read_pipeline(r))
    except redis.RedisError:
        cache, pipeline = None, None
    return SystemOut(
        scans=scans,
        stored=stored,
        cache=cache,
        pipeline=pipeline,
        slowGateSecondsLeft=metrics.slow_gate_remaining(r),
        generatedAt=int(time.time() * 1000),
    )
