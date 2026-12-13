"""Placeholder: crowd reports from visitors ("it's packed here"). No logic yet (rules in D19)."""

from __future__ import annotations

from typing import ClassVar

from app.sources.base import EventSource, SourceNotImplemented


class VisitorReportAdapter:
    """Contract this adapter must meet before it is enabled in CROWD_SOURCES (see D19):

    - Input: one report per visitor per place per 30 minutes (rate-limited by holder id, which is
      a random device id, never a name), a level word only (quiet / busy / packed), no photos,
      no free text, no location beyond the attraction id.
    - A report is NOT an entry: it must be converted into a bounded, documented adjustment
      (e.g. at most +/- 10 % of capacity, decaying over 20 minutes) and written with
      source="visitor_report", so it can be audited and purged separately.
    - Reports alone never move a place more than one level; gate scans win when both exist.
    """

    name: ClassVar[str] = "visitor_report"
    event_source: ClassVar[EventSource] = "visitor_report"
    labelled_simulated: ClassVar[bool] = False

    def ingest(self, attraction_id: str, count: int, *, gate_id: str, redis_client=None) -> int:
        raise SourceNotImplemented(
            "visitor_report is a placeholder; see the docstring for its contract"
        )
