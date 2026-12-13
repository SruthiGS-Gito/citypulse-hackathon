"""Integration tests against the local Redis container (skipped if it isn't running).
Every key gets a unique 'pytest:<id>:' prefix, so real crowd data is never touched."""

import json
import time
import uuid

import pytest
import redis

from worker.main import Settings
from worker.store import WINDOW_MS, Store


@pytest.fixture
def store():
    s = Settings()
    client = redis.Redis(
        host=s.redis_host,
        port=s.redis_port,
        password=s.redis_password.get_secret_value() or None,
        decode_responses=True,
        socket_connect_timeout=1,
    )
    try:
        client.ping()
    except redis.RedisError:
        pytest.skip("Redis not reachable (start the docker stack)")
    prefix = f"pytest:{uuid.uuid4().hex[:8]}:"
    yield Store(client, prefix=prefix)
    for key in client.scan_iter(f"{prefix}*"):
        client.delete(key)


def _now_ms() -> int:
    return int(time.time() * 1000)


def test_same_event_twice_counts_once(store):
    eid = str(uuid.uuid4())
    t = _now_ms()
    assert store.record(eid, "napier-museum", t, simulated=True) is True
    assert store.record(eid, "napier-museum", t, simulated=True) is False  # redelivery
    snap = store.recompute("napier-museum", 300, _now_ms())
    assert snap.occupancy == 1


def test_window_drops_entries_older_than_45_minutes(store):
    now = _now_ms()
    store.record(str(uuid.uuid4()), "zoo", now - WINDOW_MS - 1000, simulated=False)  # too old
    store.record(str(uuid.uuid4()), "zoo", now - 60_000, simulated=False)
    snap = store.recompute("zoo", 10, now)
    assert snap.occupancy == 1
    assert snap.simulated is False
    assert snap.confidence == "high"


def test_level_rises_and_hysteresis_holds(store):
    now = _now_ms()
    for _ in range(6):  # 6 / 10 = 0.60 -> amber
        store.record(str(uuid.uuid4()), "gallery", now, simulated=True)
    snap = store.recompute("gallery", 10, now)
    assert (snap.level, snap.changed, snap.simulated) == ("amber", True, True)
    # Recompute later with capacity 11 -> ratio 0.545: between 0.50 and 0.60, stays amber.
    snap = store.recompute("gallery", 11, now)
    assert (snap.level, snap.changed) == ("amber", False)
    raw = store.r.hgetall(store._k("crowd:gallery"))
    assert raw["level"] == "amber" and raw["simulated"] == "1"


def _history(store, aid):
    return store.r.zrange(store._k(f"crowd:hist:{aid}"), 0, -1)


def test_history_sample_written_on_change_and_throttled_when_steady(store):
    now = _now_ms()
    store.record(str(uuid.uuid4()), "trend-a", now, simulated=True)
    store.recompute("trend-a", 10, now)
    assert len(_history(store, "trend-a")) == 1
    store.recompute("trend-a", 10, now + 5_000)  # nothing changed, under a minute
    assert len(_history(store, "trend-a")) == 1
    store.record(str(uuid.uuid4()), "trend-a", now + 6_000, simulated=True)
    store.recompute("trend-a", 10, now + 6_000)  # occupancy changed
    assert len(_history(store, "trend-a")) == 2
    store.recompute("trend-a", 10, now + 70_000)  # steady but a minute passed
    assert len(_history(store, "trend-a")) == 3


def test_record_pipeline_stores_processed_at_and_end_to_end_ms(store):
    t = _now_ms()
    assert store.record_pipeline("napier-museum", t - 850, t, simulated=True) == 850
    assert store.r.hget(store._k("crowd:napier-museum"), "processed_at") == str(t)
    newest = json.loads(store.r.lindex(store._k("metrics:pipeline_ms"), 0))
    assert newest == {"ms": 850, "sim": True, "t": t}


def test_record_pipeline_never_negative_with_clock_skew(store):
    t = _now_ms()
    assert store.record_pipeline("napier-museum", t + 40, t, simulated=False) == 0


def test_pipeline_list_keeps_the_newest_200(store):
    t = _now_ms()
    for i in range(205):
        store.record_pipeline("napier-museum", t - i, t, simulated=False)
    assert store.r.llen(store._k("metrics:pipeline_ms")) == 200


def test_sources_field_reflects_simulated_and_gate_entries(store):
    t = _now_ms()
    store.record(str(uuid.uuid4()), "napier-museum", t, simulated=True)
    store.recompute("napier-museum", 100, t)
    assert store.r.hget(store._k("crowd:napier-museum"), "sources") == "simulated"
    store.record(str(uuid.uuid4()), "napier-museum", t, simulated=False)
    store.recompute("napier-museum", 100, t)
    assert store.r.hget(store._k("crowd:napier-museum"), "sources") == "simulated,gate_scan"


def test_dlq_counter(store):
    store.record_dlq("SCHEMA")
    store.record_dlq("SCHEMA")
    assert store.r.hget(store._k("metrics:dlq"), "SCHEMA") == "2"
