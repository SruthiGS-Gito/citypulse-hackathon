"""Prometheus exposition + alerts endpoint. Redis work uses DB 15, never the live DB 0."""

import json
import math

import pytest
import redis
from fastapi.testclient import TestClient

from app import metrics, prom
from app.config import get_settings
from app.crowd import NO_DATA, CrowdState
from app.main import app


def test_bucket_edges_are_inclusive_and_overflow_goes_to_inf():
    assert metrics.bucket_of(0.15) == "b:0.15"
    assert metrics.bucket_of(0.1500001) == "b:0.25"
    assert metrics.bucket_of(0.001) == "b:0.005"
    assert metrics.bucket_of(99) == "b:+Inf"


@pytest.fixture
def r15():
    st = get_settings()
    r = redis.Redis(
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


def _value(text: str, series: str) -> float:
    for line in text.splitlines():
        if line.startswith(series + " "):
            v = line.split(" ", 1)[1]
            return math.inf if v == "+Inf" else float(v)
    raise AssertionError(f"{series} missing")


def test_render_histogram_counters_cache_and_crowd_age(r15):
    for ms in (4, 40, 140, 160, 3000):  # one in 0.005, 0.05, 0.15, 0.25, +Inf
        metrics.record_scan(r15, accepted=True, code=None, ms=ms)
    metrics.record_scan(r15, accepted=False, code="ALREADY_USED", ms=12)
    metrics.record_simulated(r15, 7)
    metrics.record_cache(r15, {"crowd": 2}, {"crowd": 3, "content": 1})
    now = 1_000_000
    live = CrowdState(
        level="amber",
        occupancy=10,
        percent=66.0,
        status="SIMULATED",
        updatedAt=now - 30_000,
        confidence="high",
    )
    text = prom.render(r15, {"a": live, "b": NO_DATA}, now_ms=now)

    assert "# TYPE citypulse_scan_latency_seconds histogram" in text
    g = 'source="gate",'
    assert _value(text, f'citypulse_scan_latency_seconds_bucket{{{g}le="0.005"}}') == 1
    assert _value(text, f'citypulse_scan_latency_seconds_bucket{{{g}le="0.15"}}') == 4  # cumulative
    assert _value(text, f'citypulse_scan_latency_seconds_bucket{{{g}le="2.5"}}') == 5
    assert _value(text, f'citypulse_scan_latency_seconds_bucket{{{g}le="+Inf"}}') == 6
    assert _value(text, 'citypulse_scan_latency_seconds_count{source="gate"}') == 6
    assert _value(text, 'citypulse_scan_latency_seconds_sum{source="gate"}') == pytest.approx(3.356)
    assert _value(text, 'citypulse_scan_latency_seconds_count{source="simulated"}') == 0
    assert _value(text, 'citypulse_scans_total{result="accepted",reason="OK"}') == 5
    assert _value(text, 'citypulse_scans_total{result="rejected",reason="ALREADY_USED"}') == 1
    assert _value(text, "citypulse_simulated_entries_total") == 7
    assert _value(text, 'citypulse_cache_requests_total{cache="crowd",result="hit"}') == 2
    assert _value(text, 'citypulse_cache_requests_total{cache="content",result="miss"}') == 1
    assert _value(text, 'citypulse_crowd_data_age_seconds{attraction="a"}') == 30
    assert 'attraction="b"' not in text  # no recent data: no age series
    assert _value(text, "citypulse_attractions_with_crowd_data") == 1
    assert _value(text, "citypulse_crowd_newest_data_age_seconds") == 30


def test_newest_age_is_inf_when_no_attraction_has_data(r15):
    text = prom.render(r15, {"a": NO_DATA}, now_ms=1)
    assert _value(text, "citypulse_crowd_newest_data_age_seconds") == math.inf
    assert _value(text, "citypulse_attractions_with_crowd_data") == 0


def test_metrics_endpoint_serves_prometheus_text():
    res = TestClient(app).get("/metrics")
    if res.status_code == 503:
        pytest.skip("Redis not reachable")
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/plain; version=0.0.4")
    assert "citypulse_scan_latency_seconds_bucket" in res.text


def test_alerts_endpoint_reports_unreachable_prometheus(monkeypatch):
    monkeypatch.setattr(get_settings(), "prometheus_url", "http://127.0.0.1:1")  # nothing listens
    body = TestClient(app).get("/api/v1/system/alerts").json()
    assert body == {"prometheus": "unreachable", "alerts": [], "checkedAt": body["checkedAt"]}


def test_alerts_endpoint_maps_prometheus_rules(monkeypatch):
    rules = [
        {
            "name": "ScanLatencyP95High",
            "state": "firing",
            "annotations": {"summary": "slow"},
            "alerts": [{"activeAt": "2026-12-13T00:00:00Z", "value": "2.5e-01"}],
        },
        {
            "name": "NoCrowdData",
            "state": "inactive",
            "annotations": {"summary": "none"},
            "alerts": [],
        },
    ]
    monkeypatch.setattr("app.main._prometheus_rules", lambda base: rules)
    body = TestClient(app).get("/api/v1/system/alerts").json()
    assert body["prometheus"] == "up"
    assert [(a["name"], a["state"], a["value"]) for a in body["alerts"]] == [
        ("ScanLatencyP95High", "firing", "2.5e-01"),
        ("NoCrowdData", "inactive", None),
    ]


def test_simulated_latency_goes_to_its_own_series(r15):
    metrics.record_sim_latency(r15, 210)  # slow gate: 200 ms + work
    text = prom.render(r15, {}, now_ms=1)
    sim = 'source="simulated",'
    assert _value(text, f'citypulse_scan_latency_seconds_bucket{{{sim}le="0.15"}}') == 0
    assert _value(text, f'citypulse_scan_latency_seconds_bucket{{{sim}le="0.25"}}') == 1
    assert _value(text, 'citypulse_scan_latency_seconds_count{source="gate"}') == 0


def test_slow_gate_switch_and_ttl(r15):
    assert metrics.slow_gate_remaining(r15) is None
    assert metrics.set_slow_gate(r15, True) == metrics.SLOW_GATE_TTL_S
    assert 0 < metrics.slow_gate_remaining(r15) <= metrics.SLOW_GATE_TTL_S
    metrics.set_slow_gate(r15, False)
    assert metrics.slow_gate_remaining(r15) is None


def test_cache_ratio_and_pipeline_summary(r15):
    metrics.record_cache(r15, {"content": 3}, {"content": 1})
    assert metrics.read_cache(r15)["content"] == {"hit": 3, "miss": 1, "ratio": 0.75}
    assert metrics.read_cache(r15)["crowd"]["ratio"] is None
    for ms in (900, 1100, 1300):
        r15.lpush(metrics.PIPELINE, json.dumps({"ms": ms, "sim": True, "t": 5}))
    p = metrics.read_pipeline(r15)
    assert (p["lastMs"], p["samples"], p["p50"], p["simulatedShare"]) == (1300, 3, 1100, 1.0)
