"""The contract every crowd-data source must meet."""

from __future__ import annotations

from typing import ClassVar, Literal, Protocol

# docs/contracts/gate-scan.v1.json, field "source"
EventSource = Literal["simulated", "gate_scan", "partner_api", "visitor_report"]


class SourceDisabled(Exception):
    """The source exists but CROWD_SOURCES does not enable it."""

    def __init__(self, name: str):
        super().__init__(f"crowd source '{name}' is not enabled (CROWD_SOURCES)")
        self.name = name


class SourceNotImplemented(NotImplementedError):
    """A placeholder adapter: the contract is written, the integration is not."""


class SourceAdapter(Protocol):
    """A crowd-data source.

    Contract (all adapters):
    - `name`: the CROWD_SOURCES name; `event_source`: the value written to scans.source and the
      event's "source" field.
    - `ingest(attraction_id, count, ...)` admits `count` entries at one attraction *now* and
      returns how many were accepted. Each accepted entry must be written through
      `tickets.admit` (scan row + outbox row in ONE transaction), so the event matches
      gate-scan.v1, dedupe works, and the hero flow (CDC -> worker -> Redis) is unchanged.
    - No personal data: never store names, phone numbers, device ids or exact positions.
    - `labelled_simulated`: True if the UI must say "Simulated data" for its entries.
    """

    name: ClassVar[str]
    event_source: ClassVar[EventSource]
    labelled_simulated: ClassVar[bool]

    def ingest(self, attraction_id: str, count: int, *, gate_id: str, redis_client=None) -> int: ...
