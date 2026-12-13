"""Demo tools: reset Redis crowd state and seed a fixed, labelled scenario.

Reset removes only derived crowd state that the worker and BFF rebuild from new events:
  crowd:*        level hashes, crowd:attractions set, crowd:hist:* samples
  occupancy:*    sliding-window sets (and occupancy:sim:*)
  metrics:*      scan counters, latency samples, cache counters, pipeline timings
  demo:*         demo switches (the slow gate)
It keeps seen:* (worker dedupe markers, so replayed events still count once) and the
rate-limit buckets. Postgres scan rows are kept: they are the record, not the cache.
"""

from dataclasses import dataclass
from math import ceil

import redis

RESET_PATTERNS = ("crowd:*", "occupancy:*", "metrics:*", "demo:*")


def reset_keys(client: redis.Redis) -> int:
    """Delete the derived crowd keys with SCAN (never KEYS) in batches. Returns the count."""
    deleted = 0
    for pattern in RESET_PATTERNS:
        batch: list[str] = []
        for key in client.scan_iter(match=pattern, count=500):
            batch.append(key)
            if len(batch) >= 500:
                deleted += client.delete(*batch)
                batch = []
        if batch:
            deleted += client.delete(*batch)
    return deleted


@dataclass(frozen=True)
class ScenarioPlace:
    attraction_id: str
    target: str  # the level this occupancy should read as (SPEC §8 thresholds)
    share: float  # fraction of capacity to admit


# Small-capacity places, so seeding takes a few hundred simulated entries in total.
# Shares sit well clear of the thresholds (60 % amber, 85 % red) so the level is unambiguous.
SCENARIO: tuple[ScenarioPlace, ...] = (
    ScenarioPlace("napier-museum", "red", 0.90),
    ScenarioPlace("sree-chitra-art-gallery", "amber", 0.70),
    ScenarioPlace("keralam-museum-history-heritage", "green", 0.25),
    ScenarioPlace("kuthiramalika-palace-museum", "green", 0.30),
)


def scenario_plan(capacity_by_id: dict[str, int]) -> list[tuple[str, str, int]]:
    """(attraction_id, target, entries) for each scenario place that exists in content."""
    plan = []
    for p in SCENARIO:
        cap = capacity_by_id.get(p.attraction_id)
        if cap:
            plan.append((p.attraction_id, p.target, ceil(cap * p.share)))
    return plan
