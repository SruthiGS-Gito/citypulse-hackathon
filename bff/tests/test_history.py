"""Trend label rules (pure) and the history endpoint against real Redis (skipped if down)."""

import json
import time

import pytest
import redis
from fastapi.testclient import TestClient

from app.history import Sample, trend_of

MIN = 60_000


def _s(t, pct, level="green"):
    return Sample(t=t, percent=pct, level=level, occupancy=int(pct))


def test_trend_needs_two_samples_and_five_minutes():
    now = 100 * MIN
    assert trend_of([], now) == ("not_enough_data", None)
    assert trend_of([_s(now, 40)], now) == ("not_enough_data", None)
    assert trend_of([_s(now - 2 * MIN, 30), _s(now, 40)], now)[0] == "not_enough_data"


def test_trend_compares_with_value_15_minutes_earlier():
    now = 100 * MIN
    base = [_s(now - 20 * MIN, 10), _s(now - 15 * MIN, 30)]
    assert trend_of([*base, _s(now, 40, "amber")], now) == ("increasing", 10.0)
    assert trend_of([*base, _s(now, 33)], now) == ("steady", 3.0)
    assert trend_of([*base, _s(now, 20)], now) == ("decreasing", -10.0)


def test_trend_uses_earliest_sample_when_history_is_short():
    now = 100 * MIN
    assert trend_of([_s(now - 6 * MIN, 50, "amber"), _s(now, 62, "amber")], now) == (
        "increasing",
        12.0,
    )


@pytest.fixture
def live():
    from app.clients import redis_client
    from app.main import app, get_content
    from tests.conftest import test_content

    r = redis_client()
    try:
        r.ping()
    except redis.RedisError:
        pytest.skip("Redis not reachable (start the docker stack)")
    keys = ["crowd:hist:test-attraction", "occupancy:test-attraction", "crowd:test-attraction"]
    r.delete(*keys)
    app.dependency_overrides[get_content] = test_content
    yield r, TestClient(app)
    app.dependency_overrides.clear()
    r.delete(*keys)


def test_history_endpoint_returns_stored_samples_entries_and_trend(live):
    r, client = live
    now = int(time.time() * 1000)
    for t, pct, lvl in [
        (now - 20 * MIN, 20.0, "green"),
        (now - 15 * MIN, 30.0, "green"),
        (now - MIN, 65.0, "amber"),
    ]:
        r.zadd(
            "crowd:hist:test-attraction",
            {json.dumps({"t": t, "pct": pct, "lvl": lvl, "occ": int(pct)}): t},
        )
    r.zadd("occupancy:test-attraction", {"evt-1": now - MIN - 500, "evt-2": now - 16 * MIN})
    r.hset("crowd:test-attraction", mapping={"simulated": "1"})

    body = client.get("/api/v1/attractions/test-attraction/history").json()
    assert [s["percent"] for s in body["samples"]] == [20.0, 30.0, 65.0]
    assert body["trend"] == "increasing" and body["trendDeltaPts"] == 35.0
    assert body["simulated"] is True
    assert [e["level"] for e in body["entries"]] == ["amber", "green"]  # newest first
    assert "evt-1" not in json.dumps(body)  # event ids never leave Redis


def test_history_unknown_attraction_is_404(live):
    _, client = live
    assert client.get("/api/v1/attractions/nope-place/history").status_code == 404
