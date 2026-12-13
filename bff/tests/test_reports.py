"""Crowd reports endpoint (D36). No services needed: in-memory store and limiter."""

from __future__ import annotations

import uuid

import pytest
from fastapi.testclient import TestClient

from app import reports
from tests.conftest import seed_content

PLACE = "napier-museum"
URL = f"/api/v1/attractions/{PLACE}/crowd-reports"


class MemoryStore:
    def __init__(self):
        self.claims: dict[str, int] = {}
        self.items: dict[str, list[reports.Report]] = {}

    def claim(self, key, ttl_s):
        if key in self.claims:
            return False
        self.claims[key] = ttl_s
        return True

    def add(self, attraction_id, report):
        self.items.setdefault(attraction_id, []).append(report)

    def recent(self, attraction_id, now):
        keep = [r for r in self.items.get(attraction_id, []) if r.expiresAt > now]
        return sorted(keep, key=lambda r: r.receivedAt, reverse=True)


class Limiter:
    def __init__(self, allow=True):
        self.allow = allow
        self.calls: list[tuple[str, str]] = []

    def take(self, bucket, subject):
        self.calls.append((bucket.name, subject))
        return (True, 0) if self.allow else (False, 60)


@pytest.fixture
def env():
    from app.main import app, get_content, get_limiter, get_reports

    store, limiter = MemoryStore(), Limiter()
    app.dependency_overrides[get_content] = seed_content
    app.dependency_overrides[get_reports] = lambda: store
    app.dependency_overrides[get_limiter] = lambda: limiter
    yield TestClient(app), store, limiter
    app.dependency_overrides.clear()


def _h(holder=None):
    return {"X-Holder-Id": holder or str(uuid.uuid4())}


def test_report_is_stored_with_server_time_and_45_min_expiry(env, monkeypatch):
    client, store, _ = env
    monkeypatch.setattr(reports.time, "time", lambda: 1_800_000_000.0)
    res = client.post(URL, json={"level": "busy"}, headers=_h())
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["level"] == "amber" and body["word"] == "busy"
    assert body["source"] == "visitor_report"
    assert body["receivedAt"] == "2027-01-15T08:00:00Z"
    assert body["expiresAt"] == "2027-01-15T08:45:00Z"
    [stored] = store.items[PLACE]
    assert stored.receivedAt == 1_800_000_000.0 and stored.source == "visitor_report"


@pytest.mark.parametrize(
    "extra",
    [
        {"photo": "data:image/jpeg;base64,AAAA"},
        {"image": "x"},
        {"lat": 8.5, "lng": 76.9},
        {"receivedAt": "2020-01-01T00:00:00Z"},
        {"text": "so busy"},
    ],
)
def test_photo_location_client_time_and_text_are_rejected(env, extra):
    client, store, _ = env
    res = client.post(URL, json={"level": "busy", **extra}, headers=_h())
    assert res.status_code == 422
    assert store.items == {} and store.claims == {}
    assert "AAAA" not in res.text and "so busy" not in res.text


def test_multipart_upload_is_rejected(env):
    client, store, _ = env
    res = client.post(URL, files={"image": ("p.jpg", b"\xff\xd8\xff", "image/jpeg")}, headers=_h())
    assert res.status_code == 422
    assert store.items == {}


@pytest.mark.parametrize("bad", [{"level": "empty"}, {"level": ""}, {}, {"level": 3}])
def test_level_must_be_one_of_three_words(env, bad):
    client, _, _ = env
    assert client.post(URL, json=bad, headers=_h()).status_code == 422


def test_holder_id_required_and_must_be_uuid(env):
    client, _, _ = env
    assert client.post(URL, json={"level": "quiet"}).status_code == 422
    res = client.post(URL, json={"level": "quiet"}, headers={"X-Holder-Id": "alice"})
    assert res.status_code == 422


def test_unknown_place_is_404(env):
    client, store, _ = env
    res = client.post(
        "/api/v1/attractions/nowhere/crowd-reports", json={"level": "quiet"}, headers=_h()
    )
    assert res.status_code == 404
    assert store.items == {}


def test_one_report_per_visitor_per_place_per_30_min(env):
    client, store, _ = env
    h = _h()
    assert client.post(URL, json={"level": "busy"}, headers=h).status_code == 201
    again = client.post(URL, json={"level": "packed"}, headers=h)
    assert again.status_code == 429
    assert again.json()["error"]["code"] == "ALREADY_REPORTED"
    assert again.headers["Retry-After"] == "1800"
    assert len(store.items[PLACE]) == 1
    # Another place is fine for the same visitor; another visitor is fine for the same place.
    other = "/api/v1/attractions/kanakakkunnu-palace/crowd-reports"
    assert client.post(other, json={"level": "quiet"}, headers=h).status_code == 201
    assert client.post(URL, json={"level": "quiet"}, headers=_h()).status_code == 201


def test_holder_id_is_never_stored(env):
    client, store, _ = env
    holder = str(uuid.uuid4())
    client.post(URL, json={"level": "busy"}, headers=_h(holder))
    assert all(holder not in k for k in store.claims)
    assert all(holder not in repr(r) for r in store.items[PLACE])
    assert list(store.claims.values()) == [reports.PER_VISITOR_WINDOW_S]


def test_ip_token_bucket_returns_429(env):
    client, store, limiter = env
    limiter.allow = False
    res = client.post(URL, json={"level": "busy"}, headers=_h())
    assert res.status_code == 429
    assert res.json()["error"]["code"] == "RATE_LIMITED"
    assert limiter.calls[0][0] == "report:ip"
    assert store.items == {}


def test_list_hides_reports_older_than_45_minutes(env, monkeypatch):
    client, store, _ = env
    now = 1_800_000_000.0
    store.add(PLACE, reports.make_report("packed", now - 46 * 60))
    store.add(PLACE, reports.make_report("busy", now - 10 * 60))
    store.add(PLACE, reports.make_report("quiet", now - 5 * 60))
    store.add(PLACE, reports.make_report("busy", now - 1 * 60))
    monkeypatch.setattr("app.main.time.time", lambda: now)
    body = client.get(URL).json()
    assert body["count"] == 3
    assert body["summary"] == "amber"
    assert [r["word"] for r in body["reports"]] == ["busy", "quiet", "busy"]
    assert all(r["source"] == "visitor_report" for r in body["reports"])
    assert body["expiryMinutes"] == 45


def test_list_empty_state(env):
    client, _, _ = env
    body = client.get(URL).json()
    assert body == {**body, "count": 0, "summary": None, "latestAt": None, "reports": []}


def test_summary_tie_goes_to_busier_level():
    rs = [reports.make_report("quiet", 1.0), reports.make_report("packed", 2.0)]
    assert reports.summarise(rs) == "red"
    assert reports.summarise([]) is None


def test_visitor_key_is_keyed_and_stable():
    a = reports.visitor_key("h", PLACE, b"k1")
    assert a == reports.visitor_key("h", PLACE, b"k1")
    assert a != reports.visitor_key("h", PLACE, b"k2")
    assert a != reports.visitor_key("h", "other", b"k1")
    assert a.startswith("report:once:") and len(a) == len("report:once:") + 64
