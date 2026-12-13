"""Contract gate-scan.v1: valid events parse; anything else is Invalid (-> DLQ) or a quiet Skip."""

import json
import uuid
from datetime import UTC, datetime

import pytest

from worker.events import Invalid, Skip, parse


def _body(**over):
    body = {
        "schemaVersion": 1,
        "id": str(uuid.uuid4()),
        "attractionId": "napier-museum",
        "occurredAt": "2026-12-12T10:15:00Z",
        "source": "simulated",
        "gateId": "gate-a",
    }
    body.update(over)
    return {k: v for k, v in body.items() if v is not ...}


def _value(**over):
    return json.dumps(_body(**over)).encode()


def test_valid_event():
    ev = parse(b"napier-museum", _value(requestId="ab" * 16))
    assert ev.attraction_id == "napier-museum"
    assert ev.simulated is True and ev.source == "simulated"
    assert ev.request_id == "ab" * 16
    assert ev.scanned_at_ms == int(datetime(2026, 12, 12, 10, 15, tzinfo=UTC).timestamp() * 1000)


@pytest.mark.parametrize("source", ["simulated", "gate_scan", "partner_api", "visitor_report"])
def test_every_contract_source_is_accepted(source):
    ev = parse(b"napier-museum", _value(source=source))
    assert ev.source == source and ev.simulated == (source == "simulated")


def test_offset_timezone_is_accepted():
    ev = parse(b"napier-museum", _value(occurredAt="2026-12-12T15:45:00+05:30"))
    assert ev.scanned_at_ms == int(datetime(2026, 12, 12, 10, 15, tzinfo=UTC).timestamp() * 1000)


def test_test_attraction_is_skipped_not_dead_lettered():
    with pytest.raises(Skip):
        parse(b"test-attraction", _value(attractionId="test-attraction"))
    with pytest.raises(Skip):
        parse(b"napier-museum", _value(attractionId="test-attraction"))
    # the CDC smoke-test row from D22 (keyed test-attraction) is also skipped
    with pytest.raises(Skip):
        parse(b"test-attraction", b'{"test":true,"gateId":"cdc-smoke-test","simulated":true}')


@pytest.mark.parametrize(
    ("value", "reason"),
    [
        (b"", "EMPTY"),
        (b"not json", "NOT_JSON"),
        (b"[1, 2]", "SCHEMA"),
        (_value(id="not-a-uuid"), "SCHEMA"),
        (_value(occurredAt="yesterday"), "SCHEMA"),
        (_value(occurredAt="2026-12-12T10:15:00"), "SCHEMA"),  # no timezone
        (_value(occurredAt="2026-13-45T10:15:00Z"), "BAD_TIME"),  # right shape, not a date
        (_value(source="rumour"), "SCHEMA"),
        (_value(schemaVersion=2), "SCHEMA"),
        (_value(schemaVersion=...), "SCHEMA"),  # missing
        (_value(extra="field"), "SCHEMA"),  # additionalProperties: false
        (_value(attractionId="Napier Museum!"), "SCHEMA"),
        (_value(attractionId="other-place"), "KEY_MISMATCH"),
        # the pre-contract payload shape (eventId / scannedAt / simulated) is rejected
        (
            json.dumps(
                {
                    "eventId": str(uuid.uuid4()),
                    "attractionId": "napier-museum",
                    "scannedAt": "2026-12-12T10:15:00Z",
                    "simulated": True,
                }
            ).encode(),
            "SCHEMA",
        ),
    ],
)
def test_contract_violations_are_invalid_with_a_reason(value, reason):
    with pytest.raises(Invalid) as e:
        parse(b"napier-museum", value)
    assert e.value.reason == reason
