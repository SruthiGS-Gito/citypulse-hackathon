"""D13: suggestions and routes stay within 5 km; Koyikkal Palace is day-trip only."""

import pytest

from app.geo import WALK_RADIUS_KM, haversine_km


@pytest.fixture(autouse=True)
def _client(offline_client):
    global client
    client = offline_client


def _attractions() -> dict[str, dict]:
    return {a["id"]: a for a in client.get("/api/v1/attractions").json()}


def _km(a: dict, b: dict) -> float:
    return haversine_km(
        a["location"]["lat"], a["location"]["lng"], b["location"]["lat"], b["location"]["lng"]
    )


def test_haversine_sanity():
    # ~111 km per degree of latitude
    assert abs(haversine_km(8.0, 77.0, 9.0, 77.0) - 111.2) < 0.5


def test_koyikkal_is_the_only_day_trip():
    items = _attractions()
    assert [a for a in items if items[a]["dayTrip"]] == ["koyikkal-palace"]


def test_suggestions_are_within_5km_quieter_and_never_day_trip():
    items = _attractions()
    for origin_id, origin in items.items():
        res = client.get(f"/api/v1/attractions/{origin_id}/suggestions")
        assert res.status_code == 200
        for s in res.json():
            assert s["id"] != "koyikkal-palace"
            assert _km(origin, items[s["id"]]) <= WALK_RADIUS_KM
            rank = {"green": 1, "amber": 2, "red": 3}
            assert rank[s["level"]] < rank[origin["crowd"]["level"]]


def test_no_suggestions_when_origin_has_no_recent_data():
    from app.main import app, get_crowd
    from tests.conftest import FakeCrowd

    app.dependency_overrides[get_crowd] = lambda: FakeCrowd({})  # every place: NO_RECENT_DATA
    assert client.get("/api/v1/attractions/napier-museum/suggestions").json() == []


def test_day_trip_origin_gets_no_walking_suggestions():
    assert client.get("/api/v1/attractions/koyikkal-palace/suggestions").json() == []


def test_suggestion_radius_cannot_exceed_5km():
    res = client.get("/api/v1/attractions/napier-museum/suggestions?radiusKm=10")
    assert res.status_code == 422


def test_unknown_attraction_is_404():
    assert client.get("/api/v1/attractions/nope/suggestions").status_code == 404


def test_plan_route_legs_within_5km_and_no_day_trip():
    items = _attractions()
    for hours in range(1, 7):
        body = client.get(f"/api/v1/plan?hours={hours}").json()
        stops = body["stops"]
        assert len(stops) >= 1
        assert all(s["id"] != "koyikkal-palace" for s in stops)
        for prev, cur in zip(stops, stops[1:], strict=False):
            assert _km(items[prev["id"]], items[cur["id"]]) <= WALK_RADIUS_KM


def test_plan_rejects_bad_input():
    assert client.get("/api/v1/plan?hours=0").status_code == 422
    assert client.get("/api/v1/plan?interests=Temples").status_code == 422
