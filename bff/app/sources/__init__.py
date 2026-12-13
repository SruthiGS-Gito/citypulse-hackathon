"""Pluggable crowd-data sources (D34).

Every source turns *something that happened at a place* into accepted entries written through
the same path as a gate scan: one transaction with a scan row (`source` column) and an outbox
event that follows docs/contracts/gate-scan.v1.json. The worker cannot tell sources apart
except by the `source` field, and the UI's "Simulated data" label is derived from it.

Which sources are active is config: CROWD_SOURCES (comma list), default "simulator".
"""

from __future__ import annotations

from app.sources.base import SourceAdapter, SourceDisabled, SourceNotImplemented
from app.sources.partner_api import PartnerApiAdapter
from app.sources.simulator import SimulatorAdapter
from app.sources.visitor_report import VisitorReportAdapter

REGISTRY: dict[str, type[SourceAdapter]] = {
    "simulator": SimulatorAdapter,
    "partner_api": PartnerApiAdapter,
    "visitor_report": VisitorReportAdapter,
}


def parse_sources(raw: str) -> list[str]:
    """'simulator, partner_api' -> ['simulator', 'partner_api']. Unknown names are an error."""
    names = [n.strip() for n in raw.split(",") if n.strip()]
    unknown = [n for n in names if n not in REGISTRY]
    if unknown:
        raise ValueError(f"unknown CROWD_SOURCES entries: {', '.join(unknown)}")
    return names


def active_sources(raw: str) -> dict[str, SourceAdapter]:
    return {n: REGISTRY[n]() for n in parse_sources(raw)}


def get_source(raw: str, name: str) -> SourceAdapter:
    """The adapter `name` if CROWD_SOURCES enables it, else SourceDisabled."""
    if name not in parse_sources(raw):
        raise SourceDisabled(name)
    return REGISTRY[name]()


__all__ = [
    "REGISTRY",
    "SourceAdapter",
    "SourceDisabled",
    "SourceNotImplemented",
    "active_sources",
    "get_source",
    "parse_sources",
]
