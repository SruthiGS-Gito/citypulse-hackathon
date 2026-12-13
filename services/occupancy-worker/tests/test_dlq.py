"""Dead-letter path: invalid events go to gate.scans.dlq with the reason, are counted, and never
touch crowd state. Valid events are counted and not dead-lettered."""

import json
import uuid

from worker.main import dlq_record, handle


class FakeStore:
    def __init__(self):
        self.dlq: list[str] = []
        self.recorded: list[str] = []

    def record_dlq(self, reason):
        self.dlq.append(reason)

    def record(self, event_id, attraction_id, scanned_at_ms, simulated):
        self.recorded.append(event_id)
        return True

    def recompute(self, attraction_id, capacity, now_ms):
        class Snap:
            occupancy, level, changed = 1, "green", False

        Snap.attraction_id = attraction_id
        return Snap

    def record_pipeline(self, *a):
        return 5


def _sink():
    sent = []
    return sent, lambda reason, detail, key, value: sent.append(
        (reason, key, dlq_record(reason, detail, key, value))
    )


def test_invalid_event_goes_to_dlq_with_reason_and_is_counted():
    store, (sent, dl) = FakeStore(), _sink()
    handle(store, {"napier-museum": 300}, b"napier-museum", b'{"hello": "world"}', dl)
    assert [s[0] for s in sent] == ["SCHEMA"]
    assert store.dlq == ["SCHEMA"] and store.recorded == []
    rec = json.loads(sent[0][2])
    assert rec["reason"] == "SCHEMA" and rec["key"] == "napier-museum"
    assert rec["value"] == '{"hello": "world"}' and rec["contract"] == "gate-scan.v1"


def test_unknown_attraction_is_dead_lettered():
    store, (sent, dl) = FakeStore(), _sink()
    body = {
        "schemaVersion": 1,
        "id": str(uuid.uuid4()),
        "attractionId": "nowhere",
        "occurredAt": "2026-12-12T10:15:00Z",
        "source": "gate_scan",
    }
    handle(store, {"napier-museum": 300}, b"nowhere", json.dumps(body).encode(), dl)
    assert [s[0] for s in sent] == ["UNKNOWN_ATTRACTION"] and store.recorded == []


def test_valid_event_is_counted_not_dead_lettered():
    store, (sent, dl) = FakeStore(), _sink()
    body = {
        "schemaVersion": 1,
        "id": str(uuid.uuid4()),
        "attractionId": "napier-museum",
        "occurredAt": "2026-12-12T10:15:00Z",
        "source": "gate_scan",
    }
    handle(store, {"napier-museum": 300}, b"napier-museum", json.dumps(body).encode(), dl)
    assert sent == [] and store.recorded == [body["id"]]


def test_test_events_are_neither_counted_nor_dead_lettered():
    store, (sent, dl) = FakeStore(), _sink()
    handle(store, {}, b"test-attraction", b'{"test":true}', dl)
    assert sent == [] and store.dlq == [] and store.recorded == []


def test_dlq_record_truncates_huge_values():
    rec = json.loads(dlq_record("SCHEMA", "", b"k", b"x" * 10_000))
    assert len(rec["value"]) == 4096
