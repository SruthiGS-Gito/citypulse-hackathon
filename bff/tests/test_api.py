def test_health_ok(offline_client):
    res = offline_client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_attractions_are_labelled_and_unique(offline_client):
    res = offline_client.get("/api/v1/attractions")
    assert res.status_code == 200
    items = res.json()
    assert len(items) == 12
    assert len({a["id"] for a in items}) == 12
    # Honesty rule: capacities are illustrative; descriptions are placeholders until sourced.
    assert all(a["capacityStatus"] == "ILLUSTRATIVE" for a in items)
    assert all(a["descriptionStatus"] == "PLACEHOLDER" for a in items)
    assert all(a["crowd"]["status"] in ("LIVE", "SIMULATED", "NO_RECENT_DATA") for a in items)
    # Policy (D8): no tickets or crowd data for places of worship.
    worship = {"temple", "church", "mosque", "shrine", "place of worship"}
    assert not any(a["category"] in worship for a in items)


def test_attraction_detail_and_404(offline_client):
    assert offline_client.get("/api/v1/attractions/napier-museum").json()["id"] == "napier-museum"
    res = offline_client.get("/api/v1/attractions/nope")
    assert res.status_code == 404
    assert res.json()["error"]["code"] == "NOT_FOUND"


def test_validation_errors_never_echo_input(offline_client):
    res = offline_client.post(
        "/api/v1/scans",
        json={"token": "v1.secretish.value", "gateId": "BAD GATE", "attractionId": "x"},
        headers={"X-Gate-Key": "k"},
    )
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "VALIDATION_ERROR"
    assert "secretish" not in res.text
