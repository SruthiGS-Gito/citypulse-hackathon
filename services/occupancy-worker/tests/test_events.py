import json
import uuid
from datetime import UTC, datetime

import pytest

from worker.events import Skip, parse


def _value(**over):
    body = {
        "eventId": str(uuid.uuid4()),
        "eventType": "GateScanAccepted",
        "version": 1,
        "attractionId": "napier-museum",
        "gateId": "gate-a",
        "scannedAt": "2026-12-12T10:15:00Z",
        "simulated": True,
    }
    body.update(over)
    return json.dumps(body).encode()


def test_valid_event():
    ev = parse(b"napier-museum", _value())
    assert ev.attraction_id == "napier-museum"
    assert ev.simulated is True
    expected = datetime(2026, 12, 12, 10, 15, tzinfo=UTC).timestamp() * 1000
    assert ev.scanned_at_ms == int(expected)


def test_test_attraction_is_ignored_by_key_and_payload():
    with pytest.raises(Skip):
        parse(b"test-attraction", _value(attractionId="test-attraction"))
    with pytest.raises(Skip):
        parse(b"napier-museum", _value(attractionId="test-attraction"))


def test_cdc_smoke_test_row_shape_is_ignored():
    # The real row inserted during the CDC timebox (D22) has no eventId: must be skipped.
    raw = b'{"test":true,"gateId":"cdc-smoke-test","simulated":true}'
    with pytest.raises(Skip):
        parse(b"test-attraction", raw)


@pytest.mark.parametrize(
    "value",
    [
        b"",
        b"not json",
        _value(eventId="not-a-uuid"),
        _value(scannedAt="yesterday"),
        _value(scannedAt="2026-12-12T10:15:00"),  # no timezone
        _value(attractionId="other-place"),  # does not match key
    ],
)
def test_bad_messages_are_skipped(value):
    with pytest.raises(Skip):
        parse(b"napier-museum", value)
