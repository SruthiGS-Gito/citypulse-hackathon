"""Shared test setup.

Test-only secrets are set as environment variables BEFORE the app reads its settings; env vars
take priority over the repo .env file, so tests never depend on (or see) the real secrets.
Database logins still come from .env for the integration tests.
"""

import os
import uuid

import pytest

os.environ["QR_SIGNING_SECRET"] = "test-only-qr-secret-" + "x" * 32
os.environ["GATE_API_KEY"] = "test-only-gate-key-" + "y" * 32

from app import content as content_mod  # noqa: E402
from app.crowd import CrowdState  # noqa: E402

TEST_ATTRACTION = "test-attraction"  # the worker ignores events for this id
TEST_SECRET = os.environ["QR_SIGNING_SECRET"].encode()
GATE_KEY = os.environ["GATE_API_KEY"]


def seed_content():
    return content_mod._from_file()


def test_content():
    """Seed attractions plus a test-only venue, so scans in tests never move real crowd data."""
    extra = content_mod.AttractionContent(
        id=TEST_ATTRACTION,
        name="Test Venue",
        category="museum",
        location={"lat": 8.5089, "lng": 76.9554},
        locationStatus="ILLUSTRATIVE",
        capacity=10,
        capacityStatus="ILLUSTRATIVE",
        description="test",
        descriptionStatus="PLACEHOLDER",
        sources=[],
    )
    return (*seed_content(), extra)


class FakeCrowd:
    """Crowd reader returning fixed states: the old seed-file levels, labelled SIMULATED."""

    def __init__(self, levels: dict[str, str] | None = None):
        if levels is None:
            import json

            raw = json.loads((content_mod.DATA_DIR / "attractions.json").read_text("utf-8"))
            levels = {a["id"]: a["crowd"]["level"] for a in raw["attractions"]}
        self.levels = levels

    def states(self, ids):
        from app.crowd import NO_DATA

        return {
            aid: CrowdState(
                level=self.levels[aid],
                occupancy=1,
                percent=1.0,
                status="SIMULATED",
                updatedAt=0,
                confidence="high",
            )
            if aid in self.levels
            else NO_DATA
            for aid in ids
        }


@pytest.fixture
def offline_client():
    """App with seed-file content and the old SIMULATED seed levels: no services needed."""
    from fastapi.testclient import TestClient

    from app.main import app, get_content, get_crowd

    app.dependency_overrides[get_content] = seed_content
    app.dependency_overrides[get_crowd] = FakeCrowd
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def holder() -> str:
    return str(uuid.uuid4())
