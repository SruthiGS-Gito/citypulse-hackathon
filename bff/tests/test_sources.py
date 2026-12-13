"""Pluggable sources: CROWD_SOURCES switches adapters; placeholders refuse to ingest."""

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import app
from app.sources import (
    SourceDisabled,
    SourceNotImplemented,
    active_sources,
    get_source,
    parse_sources,
)
from app.sources.partner_api import PartnerApiAdapter
from app.sources.simulator import SimulatorAdapter
from app.sources.visitor_report import VisitorReportAdapter


def test_parse_sources_default_and_lists():
    assert parse_sources("simulator") == ["simulator"]
    assert parse_sources(" simulator , partner_api ") == ["simulator", "partner_api"]
    assert parse_sources("") == []


def test_unknown_source_name_is_an_error():
    with pytest.raises(ValueError, match="nonsense"):
        parse_sources("simulator,nonsense")


def test_config_switch_selects_adapters():
    assert isinstance(get_source("simulator", "simulator"), SimulatorAdapter)
    with pytest.raises(SourceDisabled):
        get_source("partner_api", "simulator")
    got = active_sources("partner_api,visitor_report")
    assert isinstance(got["partner_api"], PartnerApiAdapter)
    assert isinstance(got["visitor_report"], VisitorReportAdapter)


@pytest.mark.parametrize("cls", [PartnerApiAdapter, VisitorReportAdapter])
def test_placeholders_refuse_to_ingest(cls):
    with pytest.raises(SourceNotImplemented):
        cls().ingest("napier-museum", 1, gate_id="g")


def test_adapter_event_sources_match_the_contract():
    from app.contract import gate_scan_v1

    allowed = set(gate_scan_v1()["properties"]["source"]["enum"])
    for cls in (SimulatorAdapter, PartnerApiAdapter, VisitorReportAdapter):
        assert cls.event_source in allowed


@pytest.fixture
def sources_env(monkeypatch):
    def use(value: str):
        monkeypatch.setenv("CROWD_SOURCES", value)
        get_settings.cache_clear()

    yield use
    get_settings.cache_clear()


def test_sources_endpoint_reflects_config(sources_env):
    sources_env("simulator")
    body = TestClient(app).get("/api/v1/sources").json()
    assert body["simulatedActive"] is True
    assert {s["name"]: s["enabled"] for s in body["sources"]} == {
        "simulator": True,
        "partner_api": False,
        "visitor_report": False,
    }
    sources_env("partner_api")
    assert TestClient(app).get("/api/v1/sources").json()["simulatedActive"] is False


class _AllowAll:
    """Rate limiter stand-in: always allows, needs no Redis."""

    def take(self, bucket, subject):
        return True, 0


class _NoRedis:
    """Redis stand-in that fails loudly if the refused rush ever tries to use it."""

    def __getattr__(self, name):
        raise AssertionError(f"rush touched Redis ({name}) although the simulator is disabled")


def test_rush_refuses_when_simulator_disabled(sources_env, monkeypatch):
    """Hermetic: no Redis, Mongo or Postgres, and nothing read from the environment decides the
    result. Content includes the test venue, demo tools are on, the gate key is the test key, so
    the only reason left to refuse is the disabled simulator source."""
    from app.main import get_content, get_limiter, get_redis
    from tests.conftest import GATE_KEY, TEST_ATTRACTION, test_content

    monkeypatch.setenv("DEMO_TOOLS", "true")
    sources_env("partner_api")
    ingested = []
    monkeypatch.setattr(SimulatorAdapter, "ingest", lambda self, *a, **k: ingested.append(a) or 0)
    app.dependency_overrides[get_content] = test_content
    app.dependency_overrides[get_limiter] = _AllowAll
    app.dependency_overrides[get_redis] = _NoRedis
    try:
        res = TestClient(app).post(
            "/api/v1/demo/rush",
            json={"attractionId": TEST_ATTRACTION, "count": 1},
            headers={"X-Gate-Key": GATE_KEY},
        )
    finally:
        app.dependency_overrides.clear()
    assert res.status_code == 409, res.text
    assert res.json()["error"]["code"] == "SOURCE_DISABLED"
    assert ingested == []
