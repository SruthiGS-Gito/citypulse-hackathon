"""Demo reset + scenario. Reset runs against Redis DB 15 so live crowd data in DB 0 is never
touched; the endpoints are only exercised on paths that change nothing."""

import uuid

import pytest
import redis
from fastapi.testclient import TestClient

from app import demo
from app.clients import redis_client
from app.config import get_settings
from app.main import app, get_content, get_limiter
from app.ratelimit import RateLimiter
from tests.conftest import GATE_KEY, TEST_ATTRACTION, test_content


def test_scenario_plan_covers_all_three_levels_and_clears_thresholds():
    caps = {p.attraction_id: 200 for p in demo.SCENARIO}
    plan = demo.scenario_plan(caps)
    assert len(plan) == 4
    assert {t for _, t, _ in plan} == {"green", "amber", "red"}
    for _aid, target, n in plan:
        share = n / 200
        if target == "red":
            assert share >= 0.85 + 0.03
        elif target == "amber":
            assert 0.60 + 0.03 <= share <= 0.85 - 0.03
        else:
            assert share <= 0.50 - 0.03  # below amber's falling edge too


def test_scenario_plan_skips_places_missing_from_content():
    assert demo.scenario_plan({}) == []
    assert [a for a, _, _ in demo.scenario_plan({"napier-museum": 300})] == ["napier-museum"]


@pytest.fixture
def scratch_redis():
    st = get_settings()
    r = redis.Redis(  # same server and auth as the app, but DB 15, never DB 0 (live data)
        host=st.redis_host,
        port=st.redis_port,
        password=st.redis_password.get_secret_value() or None,
        db=15,
        decode_responses=True,
        socket_timeout=2,
    )
    try:
        r.ping()
    except redis.RedisError:
        pytest.skip("Redis not reachable (start the docker stack)")
    r.flushdb()
    yield r
    r.flushdb()


def test_reset_deletes_crowd_state_but_keeps_dedupe_and_rate_limits(scratch_redis):
    r = scratch_redis
    r.hset("crowd:napier-museum", mapping={"level": "red"})
    r.sadd("crowd:attractions", "napier-museum")
    r.zadd("crowd:hist:napier-museum", {"{}": 1})
    r.zadd("occupancy:napier-museum", {"e1": 1})
    r.zadd("occupancy:sim:napier-museum", {"e1": 1})
    r.hset("metrics:scans", mapping={"total": 3})
    r.rpush("metrics:scan_ms", 12)
    r.set("seen:e1", 1)
    r.hset("rl:scan:ip:1.2.3.4", mapping={"tokens": 1})
    assert demo.reset_keys(r) == 7
    left = sorted(k.decode() if isinstance(k, bytes) else k for k in r.keys("*"))
    assert left == ["rl:scan:ip:1.2.3.4", "seen:e1"]


@pytest.fixture
def client():
    try:
        redis_client().ping()
    except redis.RedisError:
        pytest.skip("Redis not reachable (start the docker stack)")
    prefix = f"rl-pytest-{uuid.uuid4().hex[:8]}"
    # ONLY the test venue: no scenario place exists, so no endpoint here can touch live data
    app.dependency_overrides[get_content] = lambda: [
        a for a in test_content() if a.id == TEST_ATTRACTION
    ]
    app.dependency_overrides[get_limiter] = lambda: RateLimiter(redis_client(), prefix=prefix)
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.mark.parametrize("path", ["/api/v1/demo/reset", "/api/v1/demo/scenario"])
def test_demo_endpoints_need_the_gate_key(client, path):
    res = client.post(path, headers={"X-Gate-Key": "nope"})
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "GATE_UNAUTHORIZED"


def test_scenario_refuses_when_its_places_are_missing_and_resets_nothing(client):
    # test content holds only 'test-attraction': nothing to seed, so it must stop before reset
    res = client.post("/api/v1/demo/scenario", headers={"X-Gate-Key": GATE_KEY})
    assert res.status_code == 404
    assert res.json()["error"]["code"] == "NOT_FOUND"


def test_reset_also_turns_the_slow_gate_off(scratch_redis):
    scratch_redis.set("demo:slow_gate", "1", ex=60)
    demo.reset_keys(scratch_redis)
    assert not scratch_redis.exists("demo:slow_gate")


@pytest.fixture
def db15_client(client, scratch_redis):
    """Demo switches go to the scratch Redis DB, never to live data."""
    from app.main import get_redis

    app.dependency_overrides[get_redis] = lambda: scratch_redis
    yield client


@pytest.mark.parametrize(
    ("path", "body"),
    [("/api/v1/demo/slow-gate", {"on": True}), ("/api/v1/demo/cache/evict", None)],
)
def test_new_demo_switches_need_the_gate_key(db15_client, scratch_redis, path, body):
    res = db15_client.post(path, json=body, headers={"X-Gate-Key": "nope"})
    assert res.status_code == 401
    assert not scratch_redis.exists("demo:slow_gate")


def test_slow_gate_on_then_restore(db15_client, scratch_redis):
    on = db15_client.post(
        "/api/v1/demo/slow-gate", json={"on": True}, headers={"X-Gate-Key": GATE_KEY}
    )
    assert on.status_code == 200
    assert on.json()["on"] is True and on.json()["delayMs"] == 200
    assert 0 < scratch_redis.ttl("demo:slow_gate") <= 900
    off = db15_client.post(
        "/api/v1/demo/slow-gate", json={"on": False}, headers={"X-Gate-Key": GATE_KEY}
    )
    assert off.json() == {"demo": True, "on": False, "expiresInSeconds": None, "delayMs": 200}
    assert not scratch_redis.exists("demo:slow_gate")


def test_slow_gate_rejects_unknown_fields(db15_client):
    res = db15_client.post(
        "/api/v1/demo/slow-gate", json={"on": True, "ms": 5000}, headers={"X-Gate-Key": GATE_KEY}
    )
    assert res.status_code == 422


def test_cache_evict_drops_only_the_content_cache(db15_client, scratch_redis):
    scratch_redis.set("cache:attractions:v1", "[]")
    scratch_redis.set("crowd:keep-me", "1")
    res = db15_client.post("/api/v1/demo/cache/evict", headers={"X-Gate-Key": GATE_KEY})
    assert res.json() == {"demo": True, "evicted": True}
    assert not scratch_redis.exists("cache:attractions:v1")
    assert scratch_redis.exists("crowd:keep-me")
