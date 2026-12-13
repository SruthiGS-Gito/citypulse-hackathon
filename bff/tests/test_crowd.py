"""Crowd freshness: never show a stale value as live. No services needed."""

from fastapi.testclient import TestClient

from app.crowd import STALE_AFTER_MS, WINDOW_MS, parse
from app.main import app, get_content, get_crowd
from tests.conftest import seed_content

NOW = 1_800_000_000_000


def _raw(**over):
    raw = {
        "level": "amber",
        "percent": "64.0",
        "occupancy": "64",
        "capacity": "100",
        "updated_at": str(NOW - 5_000),
        "last_event_at": str(NOW - 60_000),
        "confidence": "high",
        "simulated": "1",
    }
    raw.update(over)
    return raw


def test_fresh_state_is_shown_and_labelled_simulated():
    s = parse(_raw(), NOW)
    assert (s.level, s.status, s.occupancy, s.updatedAt) == ("amber", "SIMULATED", 64, NOW - 5_000)
    assert parse(_raw(simulated="0"), NOW).status == "LIVE"


def test_dead_worker_means_no_recent_data():
    s = parse(_raw(updated_at=str(NOW - STALE_AFTER_MS - 1)), NOW)
    assert (s.status, s.level) == ("NO_RECENT_DATA", None)


def test_no_scans_in_window_means_no_recent_data():
    s = parse(_raw(last_event_at=str(NOW - WINDOW_MS - 1)), NOW)
    assert s.status == "NO_RECENT_DATA"


def test_garbage_means_no_recent_data():
    assert parse({}, NOW).status == "NO_RECENT_DATA"
    assert parse(_raw(level="purple"), NOW).status == "NO_RECENT_DATA"


class _EmptyRedis:
    """Stands in for Redis with no crowd hashes at all."""

    calls = 0

    def pipeline(self, transaction=False):
        self.calls = 0
        return self

    def hgetall(self, key):
        self.calls += 1

    def hincrby(self, key, field, n):  # cache hit/miss counters: accepted, not stored
        return None

    def execute(self):
        return [{} for _ in range(self.calls)]


def test_api_returns_no_recent_data_when_redis_has_nothing():
    from app.crowd import CrowdReader

    app.dependency_overrides[get_content] = seed_content
    app.dependency_overrides[get_crowd] = lambda: CrowdReader(_EmptyRedis())
    try:
        items = TestClient(app).get("/api/v1/attractions").json()
    finally:
        app.dependency_overrides.clear()
    assert len(items) == 12
    assert all(a["crowd"]["status"] == "NO_RECENT_DATA" for a in items)
    assert all(a["crowd"]["level"] is None and a["ratio"] is None for a in items)
