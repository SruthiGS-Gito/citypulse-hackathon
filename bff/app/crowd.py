"""Read live crowd state from Redis (written by services/occupancy-worker).

Key contract with the worker (keep in sync with services/occupancy-worker/worker/store.py):
  crowd:{attractionId}  HASH  level, percent, occupancy, capacity, updated_at (ms),
                              last_event_at (ms), confidence, simulated ("1"/"0")

Freshness rule: we show NO_RECENT_DATA instead of a stale value when
  - there is no hash, or
  - the worker hasn't recomputed it for STALE_AFTER_MS (worker down), or
  - the last accepted scan is older than the 45-minute window (nothing to base a level on).
"""

from __future__ import annotations

import logging
import time
from collections.abc import Iterable
from typing import Literal

import redis
from pydantic import BaseModel

from app import metrics

log = logging.getLogger("citypulse.crowd")

WINDOW_MS = 45 * 60 * 1000
STALE_AFTER_MS = 2 * 60 * 1000

Level = Literal["green", "amber", "red"]


class CrowdState(BaseModel):
    level: Level | None
    occupancy: int | None
    percent: float | None
    status: Literal["LIVE", "SIMULATED", "NO_RECENT_DATA"]
    updatedAt: int | None  # epoch ms of the last worker computation
    confidence: Literal["high", "medium", "low"] | None
    # where the entries in the window came from (contract field "source"), e.g. ["simulated"]
    sources: list[str] = []


NO_DATA = CrowdState(
    level=None,
    occupancy=None,
    percent=None,
    status="NO_RECENT_DATA",
    updatedAt=None,
    confidence=None,
)


def parse(raw: dict[str, str], now_ms: int) -> CrowdState:
    """Turn a worker hash into a CrowdState, applying the freshness rule."""
    try:
        updated = int(raw["updated_at"])
        last_event = int(raw["last_event_at"])
        level = raw["level"]
        if level not in ("green", "amber", "red"):
            return NO_DATA
        if now_ms - updated > STALE_AFTER_MS or now_ms - last_event > WINDOW_MS:
            return NO_DATA
        confidence = raw.get("confidence")
        return CrowdState(
            level=level,  # type: ignore[arg-type]
            occupancy=int(raw["occupancy"]),
            percent=float(raw["percent"]),
            status="SIMULATED" if raw.get("simulated") == "1" else "LIVE",
            updatedAt=updated,
            confidence=confidence if confidence in ("high", "medium", "low") else None,  # type: ignore[arg-type]
            sources=[x for x in raw.get("sources", "").split(",") if x]
            or (["simulated"] if raw.get("simulated") == "1" else ["gate_scan"]),
        )
    except (KeyError, ValueError):
        return NO_DATA


class CrowdReader:
    def __init__(self, client: redis.Redis):
        self._r = client

    def states(self, ids: Iterable[str], record: bool = True) -> dict[str, CrowdState]:
        ids = list(ids)
        try:
            pipe = self._r.pipeline(transaction=False)
            for aid in ids:
                pipe.hgetall(f"crowd:{aid}")
            raws = pipe.execute()
        except redis.RedisError:
            # Degrade honestly: no live data rather than a failed page.
            log.warning("redis unavailable; crowd shown as NO_RECENT_DATA")
            return {aid: NO_DATA for aid in ids}
        now_ms = int(time.time() * 1000)
        out = {
            aid: parse(raw, now_ms) if raw else NO_DATA for aid, raw in zip(ids, raws, strict=True)
        }
        # cache-aside accounting: a hit is a fresh value, a miss is absent or stale
        if record:  # /metrics reads without counting, so scrapes don't skew hit rates
            hits = sum(1 for st in out.values() if st.status != "NO_RECENT_DATA")
            metrics.record_cache(self._r, {"crowd": hits}, {"crowd": len(out) - hits})
        return out
