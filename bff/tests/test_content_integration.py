"""MongoDB content + Redis cache-aside, against the real containers (skipped if down).
Requires the seed: `python -m app.seed_mongo`."""

import json

import pytest
import redis
from fastapi.testclient import TestClient
from pymongo.errors import PyMongoError

from app.clients import mongo_db, redis_client
from app.content import ATTRACTIONS, CACHE_KEY, load_attractions
from app.main import app, get_crowd
from tests.conftest import FakeCrowd


@pytest.fixture(scope="module")
def services():
    try:
        redis_client().ping()
        if mongo_db()[ATTRACTIONS].count_documents({}) == 0:
            pytest.skip("MongoDB not seeded (run python -m app.seed_mongo)")
    except (PyMongoError, redis.RedisError):
        pytest.skip("MongoDB/Redis not reachable (start the docker stack)")


def test_cache_aside_fills_then_serves_from_redis(services):
    r = redis_client()
    r.delete(CACHE_KEY)
    seen: list[str] = []
    first = load_attractions(r, on_status=seen.append)  # miss -> Mongo -> cache
    assert len(first) == 12
    cached = r.get(CACHE_KEY)
    assert cached and len(json.loads(cached)) == 12
    assert 0 < r.ttl(CACHE_KEY) <= 60
    assert load_attractions(r, on_status=seen.append) == first  # hit
    assert seen == ["MISS", "HIT"]


def test_attractions_endpoint_reports_cache_and_timing_headers(services):
    app.dependency_overrides[get_crowd] = FakeCrowd
    try:
        client = TestClient(app)
        redis_client().delete(CACHE_KEY)
        cold = client.get("/api/v1/attractions")
        warm = client.get("/api/v1/attractions")
    finally:
        app.dependency_overrides.clear()
    assert (cold.headers["X-Cache"], warm.headers["X-Cache"]) == ("MISS", "HIT")
    assert float(warm.headers["X-Response-Ms"]) >= 0


def test_attractions_endpoint_reads_mongo(services):
    app.dependency_overrides[get_crowd] = FakeCrowd
    try:
        items = TestClient(app).get("/api/v1/attractions").json()
    finally:
        app.dependency_overrides.clear()
    assert len(items) == 12
    napier = next(a for a in items if a["id"] == "napier-museum")
    assert napier["location"] == {"lat": 8.5089308, "lng": 76.9551433}
    assert napier["descriptionStatus"] == "PLACEHOLDER"


def test_walk_from_mongo_with_language_fallback(services):
    client = TestClient(app)
    en = client.get("/api/v1/walks/walk-museum-compound").json()
    assert [s["attractionId"] for s in en["stops"]] == [
        "napier-museum",
        "thiruvananthapuram-zoo",
        "sree-chitra-art-gallery",
        "kanakakkunnu-palace",
    ]
    assert all(s["textStatus"] == "SOURCED_DRAFT" for s in en["stops"])
    ml = client.get("/api/v1/walks/walk-museum-compound?lang=ml").json()
    # Malayalam is machine translated: served in Malayalam, and its status says so.
    assert all(s["lang"] == "ml" and s["fallbackFrom"] is None for s in ml["stops"])
    assert all(s["textStatus"] == "MACHINE_TRANSLATED" for s in ml["stops"])
    hi = client.get("/api/v1/walks/walk-museum-compound?lang=hi").json()
    # Hindi has no text: English, clearly marked as a fallback.
    assert all(s["lang"] == "en" and s["fallbackFrom"] == "hi" for s in hi["stops"])
    assert client.get("/api/v1/walks/nope").status_code == 404
