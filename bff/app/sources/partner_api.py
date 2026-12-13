"""Placeholder: counts pushed by a partner system (e.g. a venue's own ticketing). No logic yet."""

from __future__ import annotations

from typing import ClassVar

from app.sources.base import EventSource, SourceNotImplemented


class PartnerApiAdapter:
    """Contract this adapter must meet before it is enabled in CROWD_SOURCES:

    - Input: a partner's signed, server-to-server batch "N entries at <attractionId> between
      <from> and <to>", authenticated per partner (own key, rotated; not the gate key),
      rate-limited, every field validated server-side (known attraction id, 0 <= N <= capacity,
      time window not in the future and at most 15 minutes long).
    - Output: N entries via `tickets.admit`, source="partner_api", each with a stable event id
      derived from (partner, batch id, index) so a resent batch is deduped, not double counted.
    - Aggregate counts only: no visitor names, ticket numbers or device ids.
    - labelled_simulated = False only once real partner data flows; until then it stays off.
    """

    name: ClassVar[str] = "partner_api"
    event_source: ClassVar[EventSource] = "partner_api"
    labelled_simulated: ClassVar[bool] = False

    def ingest(self, attraction_id: str, count: int, *, gate_id: str, redis_client=None) -> int:
        raise SourceNotImplemented(
            "partner_api is a placeholder; see the docstring for its contract"
        )
