"""Parse and validate one gate.scans message against the v1 contract. Pure function, no I/O.

Contract: docs/contracts/gate-scan.v1.json (JSON Schema 2020-12).
- `Skip`: our own smoke-test events (test-attraction). Ignored quietly, not an error.
- `Invalid`: anything that breaks the contract. The worker sends it to the dead-letter topic
  gate.scans.dlq with the reason and counts it; it is never counted as a visitor.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime
from functools import lru_cache
from pathlib import Path

from jsonschema import Draft202012Validator

TEST_ATTRACTION = "test-attraction"  # CDC smoke-test / pytest events: never counted
CONTRACT_PATH = Path(__file__).resolve().parents[3] / "docs" / "contracts" / "gate-scan.v1.json"


@dataclass(frozen=True)
class ScanEvent:
    event_id: str
    attraction_id: str
    scanned_at_ms: int
    source: str
    request_id: str | None = None

    @property
    def simulated(self) -> bool:
        return self.source == "simulated"


class Skip(Exception):
    """Our own test events: not counted, not dead-lettered."""


class Invalid(Exception):
    """Breaks the contract. `reason` is a short code used as the DLQ reason and metric label."""

    def __init__(self, reason: str, detail: str = ""):
        super().__init__(f"{reason}: {detail}" if detail else reason)
        self.reason = reason
        self.detail = detail


@lru_cache
def validator() -> Draft202012Validator:
    schema = json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema)


def parse(key: bytes | None, value: bytes | None) -> ScanEvent:
    key_s = key.decode("utf-8", "replace") if key else ""
    if key_s == TEST_ATTRACTION:
        raise Skip("test event")
    if not value:
        raise Invalid("EMPTY")
    try:
        data = json.loads(value)
    except ValueError:
        raise Invalid("NOT_JSON") from None
    if isinstance(data, dict) and data.get("attractionId") == TEST_ATTRACTION:
        raise Skip("test event")
    errors = sorted(validator().iter_errors(data), key=lambda e: list(e.path))
    if errors:
        e = errors[0]
        where = "/".join(str(p) for p in e.path) or "(root)"
        raise Invalid("SCHEMA", f"{where}: {e.validator} failed")
    if data["attractionId"] != key_s:
        raise Invalid("KEY_MISMATCH", "attractionId does not match the message key")
    try:
        occurred = datetime.fromisoformat(data["occurredAt"].replace("Z", "+00:00"))
    except ValueError:
        raise Invalid("BAD_TIME", "occurredAt is not a real date-time") from None
    return ScanEvent(
        event_id=data["id"],
        attraction_id=data["attractionId"],
        scanned_at_ms=int(occurred.timestamp() * 1000),
        source=data["source"],
        request_id=data.get("requestId"),
    )
