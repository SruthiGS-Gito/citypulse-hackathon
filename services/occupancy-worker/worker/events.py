"""Parse and validate one gate.scans message. Pure function, no I/O."""

from __future__ import annotations

import json
import re
import uuid
from dataclasses import dataclass
from datetime import datetime

TEST_ATTRACTION = "test-attraction"  # CDC smoke-test / pytest events: never counted
_SLUG = re.compile(r"^[a-z0-9-]{1,64}$")


@dataclass(frozen=True)
class ScanEvent:
    event_id: str
    attraction_id: str
    scanned_at_ms: int
    simulated: bool


class Skip(Exception):
    """Message is not counted; the reason is logged and the offset still committed."""


def parse(key: bytes | None, value: bytes | None) -> ScanEvent:
    key_s = key.decode("utf-8", "replace") if key else ""
    if key_s == TEST_ATTRACTION:
        raise Skip("test event")
    if not value:
        raise Skip("empty value")
    try:
        data = json.loads(value)
        event_id = str(uuid.UUID(str(data["eventId"])))
        attraction_id = str(data["attractionId"])
        scanned = datetime.fromisoformat(str(data["scannedAt"]).replace("Z", "+00:00"))
        simulated = bool(data.get("simulated", False))
    except (ValueError, KeyError, TypeError):
        raise Skip("malformed payload") from None
    if attraction_id == TEST_ATTRACTION:
        raise Skip("test event")
    if not _SLUG.match(attraction_id) or attraction_id != key_s:
        raise Skip("attraction id missing or does not match message key")
    if scanned.tzinfo is None:
        raise Skip("scannedAt has no timezone")
    return ScanEvent(event_id, attraction_id, int(scanned.timestamp() * 1000), simulated)
