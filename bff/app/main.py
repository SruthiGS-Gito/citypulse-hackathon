"""CityPulse BFF (Backend-for-Frontend) — built for Brief #08.

Content (attractions, audio walk) comes from MongoDB, cached in Redis (cache-aside).
Live crowd levels come from Redis hashes written by the occupancy worker.
Passes and scans live in Postgres; each accepted scan also writes an outbox row that
Debezium (CDC) publishes to Redpanda.
"""

from __future__ import annotations

import hmac
import logging
import re
import time
import uuid
from datetime import UTC, datetime
from typing import Annotated, Literal

import psycopg
import redis
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi import Path as PathParam
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field
from pymongo.errors import PyMongoError

from app import qr, tickets
from app.clients import pg_conn, redis_client
from app.config import get_settings
from app.content import AttractionContent, Walk, load_attractions, load_walk
from app.crowd import NO_DATA, CrowdReader, CrowdState
from app.geo import WALK_RADIUS_KM, day_trip_ids, haversine_km, within_radius
from app.ratelimit import (
    PASS_PER_HOLDER,
    PASS_PER_IP,
    RUSH_PER_IP,
    SCAN_PER_GATE,
    SCAN_PER_IP,
    Bucket,
    RateLimiter,
)

# ---------- Logging: never log tokens ----------

_TOKEN_RE = re.compile(r"v1\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}")


class RedactTokens(logging.Filter):
    """Belt and braces: we never pass tokens to the logger, but redact any that slip in."""

    def filter(self, record: logging.LogRecord) -> bool:
        msg = record.getMessage()
        if _TOKEN_RE.search(msg):
            record.msg, record.args = _TOKEN_RE.sub("[REDACTED_TOKEN]", msg), ()
        return True


for _name in ("", "uvicorn", "uvicorn.access", "uvicorn.error", "citypulse"):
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


def get_content(r: Annotated[redis.Redis, Depends(get_redis)]) -> tuple[AttractionContent, ...]:
    return load_attractions(r)


def get_crowd(r: Annotated[redis.Redis, Depends(get_redis)]) -> CrowdReader:
    return CrowdReader(r)


def get_limiter(r: Annotated[redis.Redis, Depends(get_redis)]) -> RateLimiter:
    return RateLimiter(r)


def require_secrets() -> None:
    try:
        get_settings().require_secrets()
    except RuntimeError as e:
        log.error("server misconfigured: %s", e)
        raise HTTPException(503, {"code": "SERVER_MISCONFIGURED", "message": str(e)}) from None


Content = Annotated[tuple[AttractionContent, ...], Depends(get_content)]
Crowd = Annotated[CrowdReader, Depends(get_crowd)]
Limiter = Annotated[RateLimiter, Depends(get_limiter)]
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
)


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
def list_attractions(content: Content, crowd: Crowd) -> list[AttractionOut]:
    return _enrich(content, crowd)


@app.get("/api/v1/attractions/{attraction_id}", response_model=AttractionOut)
def get_attraction(attraction_id: AttractionId, content: Content, crowd: Crowd) -> AttractionOut:
    return _find(_enrich(content, crowd), attraction_id)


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
    x_gate_key: Annotated[str, Header(alias="X-Gate-Key", max_length=256)],
) -> ScanOut:
    """Validate a QR token at a gate. Each rejection has its own reason code."""
    t0 = time.perf_counter()
    s = get_settings()
    _limit(limiter, SCAN_PER_IP, _client_ip(request))  # before auth: slows key guessing
    _check_gate_key(x_gate_key)
    _limit(limiter, SCAN_PER_GATE, body.gateId)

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
                conn, claims, gate_id=body.gateId, simulated=body.simulated, now=now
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


@app.post("/api/v1/demo/rush", response_model=RushOut, dependencies=[Depends(require_secrets)])
def simulate_rush(
    body: RushIn,
    request: Request,
    content: Content,
    limiter: Limiter,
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

    secret = get_settings().qr_signing_secret.get_secret_value().encode()
    now = datetime.now(UTC)
    start = now.astimezone(tickets.IST).replace(minute=0, second=0, microsecond=0)
    start_utc, end_utc = tickets.validate_slot(start, now)
    sim_holder = str(uuid.uuid4())  # one throwaway holder per burst, no person behind it
    admitted = 0
    with pg_conn() as conn:
        for _ in range(body.count):
            row = tickets.create_pass(conn, sim_holder, body.attractionId, start_utc, end_utc)
            token, _exp = qr.sign(
                secret,
                pass_id=row.id,
                attraction_id=row.attraction_id,
                slot_start=int(row.slot_start.timestamp()),
                slot_end=int(row.slot_end.timestamp()),
            )
            claims = qr.verify(secret, token)
            if claims.aid != body.attractionId or not tickets.in_entry_window(
                claims, int(time.time())
            ):
                continue
            tickets.admit(conn, claims, gate_id=body.gateId, simulated=True)
            admitted += 1
    log.info("demo rush attraction=%s admitted=%d (simulated)", body.attractionId, admitted)
    return RushOut(
        attractionId=body.attractionId,
        requested=body.count,
        admitted=admitted,
        serverMs=round((time.perf_counter() - t0) * 1000, 1),
    )
