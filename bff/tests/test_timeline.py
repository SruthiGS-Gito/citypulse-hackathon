"""Time selector: past values from stored scans, forecast = booked passes + usual entries."""

from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from app import timeline
from app.main import app, get_content
from tests.conftest import test_content

NOW = datetime(2026, 12, 13, 8, 30, tzinfo=UTC)  # 14:00 IST


class FakeConn:
    """Answers the timeline's three query shapes from fixed numbers."""

    def __init__(self, *, booked=None, window=None, earlier_days=False):
        self.booked = booked or {}
        self.window = window or {}
        self.earlier_days = earlier_days

    def execute(self, sql, params):
        conn = self

        class R:
            def fetchall(self):
                if "FROM passes" in sql:
                    return list(conn.booked.items())
                return list(conn.window.items())

            def fetchone(self):
                return (1,) if conn.earlier_days else None

        return R()


def test_level_thresholds():
    assert timeline.level_for(0.59) == "green"
    assert timeline.level_for(0.60) == "amber"
    assert timeline.level_for(0.85) == "red"


def test_forecast_adds_booked_passes_to_usual_history():
    conn = FakeConn(booked={"napier-museum": 30}, window={"napier-museum": 40}, earlier_days=True)
    tl = timeline.crowd_at(conn, {"napier-museum": 100}, "+2h", now=NOW)
    p = tl.places[0]
    assert tl.kind == "forecast" and tl.label == "Predicted from simulated history"
    assert (p.booked, p.usual, p.expected) == (30, 40.0, 70)
    assert p.level == "amber" and p.percent == 70.0
    assert tl.at == datetime(2026, 12, 13, 10, 30, tzinfo=UTC)
    assert "30 timed passes booked" in tl.why and "earlier day" in tl.why


def test_forecast_without_earlier_days_uses_todays_average_and_says_so():
    conn = FakeConn(window={"napier-museum": 80})
    tl = timeline.crowd_at(conn, {"napier-museum": 100}, "+1h", now=NOW)
    # 06:00-14:00 IST = 8 h = 10.67 windows of 45 min -> 7.5 per window
    assert tl.places[0].usual == 7.5
    assert "no earlier days stored yet" in tl.why


def test_earlier_reports_the_busiest_hour_per_place():
    conn = FakeConn(window={"napier-museum": 90})
    tl = timeline.crowd_at(conn, {"napier-museum": 100, "veli": 50}, "earlier", now=NOW)
    by = {p.attraction_id: p for p in tl.places}
    assert tl.kind == "past"
    assert by["napier-museum"].level == "red" and by["napier-museum"].expected == 90
    assert by["veli"].level is None  # no stored scans: no value, never invented


def test_unknown_when_is_rejected():
    with pytest.raises(ValueError):
        timeline.crowd_at(FakeConn(), {}, "+9h", now=NOW)


def test_endpoint_validates_when():
    app.dependency_overrides[get_content] = test_content
    try:
        res = TestClient(app).get("/api/v1/crowd/at", params={"when": "tomorrow"})
        assert res.status_code == 422
    finally:
        app.dependency_overrides.clear()


def test_endpoint_shape_against_live_db():
    app.dependency_overrides[get_content] = test_content
    try:
        res = TestClient(app).get("/api/v1/crowd/at", params={"when": "+1h"})
    finally:
        app.dependency_overrides.clear()
    if res.status_code == 503:
        pytest.skip("Postgres not reachable (start the docker stack)")
    body = res.json()
    assert res.status_code == 200, res.text
    assert body["kind"] == "forecast" and body["label"] == "Predicted from simulated history"
    assert body["why"] and isinstance(body["places"], list)
