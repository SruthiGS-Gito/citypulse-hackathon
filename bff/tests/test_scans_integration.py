"""Pass purchase + gate scan against the real Postgres and Redis containers.

Skipped if the docker stack isn't running. Every pass is for 'test-attraction', so the
outbox events these tests create are ignored by the occupancy worker (real crowd data is
never touched). Rate-limit buckets use a unique prefix per test.
"""

import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import jsonschema
import psycopg
import pytest
import redis
from fastapi.testclient import TestClient

from app import qr, tickets
from app.clients import pg_conn, redis_client
from app.contract import gate_scan_v1
from app.main import app, get_content, get_limiter
from app.ratelimit import RateLimiter
from tests.conftest import GATE_KEY, TEST_ATTRACTION, TEST_SECRET, test_content


@pytest.fixture(scope="module")
def services():
    try:
        with pg_conn() as conn:
            conn.execute("SELECT 1")
        redis_client().ping()
    except (psycopg.OperationalError, redis.RedisError):
        pytest.skip("Postgres/Redis not reachable (start the docker stack)")
    yield
    with pg_conn() as conn:  # tidy up rows created by these tests (outbox rows are kept)
        conn.execute("DELETE FROM scans WHERE attraction_id = %s", (TEST_ATTRACTION,))
        conn.execute("DELETE FROM passes WHERE attraction_id = %s", (TEST_ATTRACTION,))
        conn.commit()


@pytest.fixture
def client(services):
    prefix = f"rl-pytest-{uuid.uuid4().hex[:8]}"
    app.dependency_overrides[get_content] = test_content
    app.dependency_overrides[get_limiter] = lambda: RateLimiter(redis_client(), prefix=prefix)
    yield TestClient(app)
    app.dependency_overrides.clear()


def _current_slot() -> str:
    """Start of the current hour in IST, so the pass can be scanned right now."""
    ist = tickets.IST
    now = datetime.now(ist)
    start = now.replace(minute=0, second=0, microsecond=0)
    if (start + tickets.SLOT_LENGTH - now) < timedelta(minutes=2):  # about to end: next slot
        start += tickets.SLOT_LENGTH
    return start.isoformat()


def _buy(client, holder, slot=None, attraction=TEST_ATTRACTION):
    return client.post(
        "/api/v1/passes",
        json={"attractionId": attraction, "slotStart": slot or _current_slot()},
        headers={"X-Holder-Id": holder},
    )


def _scan(client, token, venue=TEST_ATTRACTION, gate="pytest-gate", key=GATE_KEY):
    return client.post(
        "/api/v1/scans",
        json={"token": token, "gateId": gate, "attractionId": venue, "simulated": True},
        headers={"X-Gate-Key": key},
    )


def _code(res):
    return res.json()["error"]["code"]


# ---------- Passes ----------


def test_buy_pass_returns_demo_payment_and_short_lived_qr(client, holder):
    res = _buy(client, holder)
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["status"] == "booked"
    assert body["payment"]["ref"].startswith("DEMO-") and body["payment"]["amountPaise"] == 0
    claims = qr.verify(TEST_SECRET, body["qr"]["token"])
    assert claims.pid == body["passId"] and claims.aid == TEST_ATTRACTION
    assert claims.exp - claims.iat == 60


def test_buy_pass_validates_input(client, holder):
    assert _code(_buy(client, holder, attraction="nowhere")) == "NOT_FOUND"
    assert _code(_buy(client, holder, slot="2026-01-01T10:00:00+05:30")) == "BAD_SLOT"  # past
    later = datetime.now(tickets.IST).replace(minute=30, second=0, microsecond=0) + timedelta(
        hours=2
    )
    assert _code(_buy(client, holder, slot=later.isoformat())) == "BAD_SLOT"  # not on the hour
    res = client.post(
        "/api/v1/passes", json={"attractionId": TEST_ATTRACTION, "slotStart": _current_slot()}
    )
    assert res.status_code == 422  # missing X-Holder-Id
    res = client.post(
        "/api/v1/passes",
        headers={"X-Holder-Id": "not-a-uuid"},
        json={"attractionId": TEST_ATTRACTION, "slotStart": _current_slot()},
    )
    assert res.status_code == 422


def test_qr_refresh_only_for_owner(client, holder):
    pass_id = _buy(client, holder).json()["passId"]
    ok = client.get(f"/api/v1/passes/{pass_id}/qr", headers={"X-Holder-Id": holder})
    assert ok.status_code == 200
    other = client.get(f"/api/v1/passes/{pass_id}/qr", headers={"X-Holder-Id": str(uuid.uuid4())})
    assert other.status_code == 404


# ---------- Scans: each rejection has its own reason code ----------


def test_scan_admits_once_then_already_used(client, holder):
    token = _buy(client, holder).json()["qr"]["token"]
    first = _scan(client, token)
    assert first.status_code == 200, first.text
    assert first.json()["result"] == "admitted"
    second = _scan(client, token)
    assert (second.status_code, _code(second)) == (409, "ALREADY_USED")


def test_scan_writes_scan_and_outbox_rows_together(client, holder):
    body = _buy(client, holder).json()
    res = _scan(client, body["qr"]["token"])
    assert res.status_code == 200
    rid = res.headers["X-Request-Id"]
    with pg_conn() as conn:
        rows = conn.execute(
            "SELECT scanned_at, source FROM scans WHERE pass_id = %s", (body["passId"],)
        ).fetchall()
        event = conn.execute(
            "SELECT aggregatetype, aggregateid, type, payload FROM outbox "
            "WHERE aggregateid = %s AND payload->>'requestId' = %s",
            (TEST_ATTRACTION, rid),
        ).fetchone()
    assert len(rows) == 1
    scanned_at, source = rows[0]
    assert source == "simulated"  # the test helper flags its scans simulated
    assert event is not None
    assert event[:3] == ("gate.scans", TEST_ATTRACTION, "GateScanAccepted")
    payload = event[3]
    # contract gate-scan.v1, with the same correlation id as the HTTP response
    jsonschema.validate(payload, gate_scan_v1())
    assert payload["occurredAt"] == scanned_at.astimezone(UTC).isoformat().replace("+00:00", "Z")
    assert (payload["source"], payload["requestId"]) == ("simulated", rid)
    # No personal link in the event: no pass id, no holder id.
    assert body["passId"] not in str(payload) and holder not in str(payload)


def test_tampered_token(client, holder):
    token = _buy(client, holder).json()["qr"]["token"]
    bad = token[:-2] + ("A" if token[-2] != "A" else "B") + token[-1]
    assert _code(_scan(client, bad)) == "TOKEN_TAMPERED"


def test_expired_token(client, holder):
    body = _buy(client, holder).json()
    claims = qr.verify(TEST_SECRET, body["qr"]["token"])
    old, _ = qr.sign(
        TEST_SECRET,
        pass_id=claims.pid,
        attraction_id=claims.aid,
        slot_start=claims.ss,
        slot_end=claims.se,
        now=claims.iat - 120,  # issued two minutes ago, lived 60 s
    )
    assert _code(_scan(client, old)) == "TOKEN_EXPIRED"


def test_wrong_venue(client, holder):
    token = _buy(client, holder).json()["qr"]["token"]
    assert _code(_scan(client, token, venue="napier-museum")) == "WRONG_VENUE"


def test_wrong_slot(client, holder):
    future = datetime.now(tickets.IST).replace(minute=0, second=0, microsecond=0) + timedelta(
        hours=3
    )
    token = _buy(client, holder, slot=future.isoformat()).json()["qr"]["token"]
    assert _code(_scan(client, token)) == "OUTSIDE_SLOT"


def test_malformed_token_and_bad_gate_key(client):
    assert _code(_scan(client, "v1.nope")) == "TOKEN_MALFORMED"
    res = _scan(client, "v1.nope", key="wrong-key")
    assert (res.status_code, _code(res)) == (401, "GATE_UNAUTHORIZED")


def test_concurrent_double_scan_admits_exactly_one(services, holder):
    """8 gates scan the same pass at the same instant: one admitted, seven ALREADY_USED."""
    now = datetime.now(UTC)
    start = now.replace(minute=0, second=0, microsecond=0)
    with pg_conn() as conn:
        row = tickets.create_pass(conn, holder, TEST_ATTRACTION, start, start + timedelta(hours=1))
    token, _ = qr.sign(
        TEST_SECRET,
        pass_id=row.id,
        attraction_id=TEST_ATTRACTION,
        slot_start=int(row.slot_start.timestamp()),
        slot_end=int(row.slot_end.timestamp()),
    )
    claims = qr.verify(TEST_SECRET, token)
    n = 8
    barrier = threading.Barrier(n)

    def attempt(i: int) -> str:
        with pg_conn() as conn:
            barrier.wait()
            try:
                tickets.admit(conn, claims, gate_id=f"pytest-gate-{i}", source="simulated")
                return "admitted"
            except tickets.Rejected as e:
                return e.code

    with ThreadPoolExecutor(max_workers=n) as pool:
        results = list(pool.map(attempt, range(n)))

    assert results.count("admitted") == 1, results
    assert results.count("ALREADY_USED") == n - 1, results
    with pg_conn() as conn:
        assert (
            conn.execute("SELECT count(*) FROM scans WHERE pass_id = %s", (row.id,)).fetchone()[0]
            == 1
        )


# ---------- Rate limiting (token bucket) ----------


def test_scan_endpoint_is_rate_limited_per_gate(client):
    # Bucket: capacity 20, refill 10/s. Send 60 so the bucket drains even if each request
    # takes ~20 ms (25 requests did not: the refill kept up). The first 20 always get through.
    codes = [_scan(client, "v1.nope", gate="pytest-burst").status_code for _ in range(60)]
    assert codes[:20] == [422] * 20  # bucket capacity 20: these reach token validation
    assert 429 in codes[20:]


def test_pass_purchase_is_rate_limited_per_holder(client, holder):
    codes = [_buy(client, holder).status_code for _ in range(7)]
    assert codes[:5] == [201] * 5  # holder bucket capacity 5
    assert codes[5] == 429


# ---------- Demo: simulate rush ----------


def test_rush_admits_simulated_passes_through_real_path(client):
    res = client.post(
        "/api/v1/demo/rush",
        json={"attractionId": TEST_ATTRACTION, "count": 3, "gateId": "pytest-rush"},
        headers={"X-Gate-Key": GATE_KEY},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert (body["simulated"], body["admitted"]) == (True, 3)
    with pg_conn() as conn:
        n = conn.execute(
            "SELECT count(*) FROM scans WHERE gate_id = %s AND simulated", ("pytest-rush",)
        ).fetchone()[0]
    assert n >= 3


def test_rush_needs_gate_key_and_bounded_count(client):
    url = "/api/v1/demo/rush"
    ok = {"attractionId": TEST_ATTRACTION, "count": 1}
    assert _code(client.post(url, json=ok, headers={"X-Gate-Key": "nope"})) == "GATE_UNAUTHORIZED"
    too_many = {"attractionId": TEST_ATTRACTION, "count": 201}
    assert client.post(url, json=too_many, headers={"X-Gate-Key": GATE_KEY}).status_code == 422


def test_scan_reports_server_time(client, holder):
    token = _buy(client, holder).json()["qr"]["token"]
    body = _scan(client, token).json()
    assert body["serverMs"] >= 0


def test_system_metrics_count_accepted_and_rejected_scans(client, holder):
    before = client.get("/api/v1/system/metrics").json()
    token = _buy(client, holder).json()["qr"]["token"]
    assert _scan(client, token).status_code == 200
    assert _code(_scan(client, token)) == "ALREADY_USED"
    after = client.get("/api/v1/system/metrics").json()
    assert after["simulated"] is True
    assert after["scans"]["accepted"] == before["scans"]["accepted"] + 1
    assert after["scans"]["rejected"] == before["scans"]["rejected"] + 1
    assert after["scans"]["byReason"]["ALREADY_USED"] >= 1
    assert after["scans"]["latency"]["p95"] is not None
    assert after["stored"]["total"] >= 1
