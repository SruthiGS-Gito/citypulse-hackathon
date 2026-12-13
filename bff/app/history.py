"""Crowd history for the CrowdPulse trend chart, read from Redis.

Written by the worker (services/occupancy-worker/worker/store.py):
  crowd:hist:{aid}   ZSET  member = JSON {t, pct, lvl, occ}, score = t (ms)
  occupancy:{aid}    ZSET  member = eventId, score = scannedAt (ms); only timestamps leave here
Everything returned is a stored value; nothing is interpolated or invented.
"""

from __future__ import annotations

import json
import logging
from typing import Literal

import redis
from pydantic import BaseModel

from app.crowd import WINDOW_MS, Level

log = logging.getLogger("citypulse.history")

TREND_LOOKBACK_MS = 15 * 60_000
TREND_MIN_SPAN_MS = 5 * 60_000
TREND_THRESHOLD_PTS = 5.0
Trend = Literal["increasing", "steady", "decreasing", "not_enough_data"]


class Sample(BaseModel):
    t: int
    percent: float
    level: Level
    occupancy: int


class Entry(BaseModel):
    t: int
    level: Level | None


class History(BaseModel):
    attractionId: str
    samples: list[Sample]
    entries: list[Entry]
    trend: Trend
    trendDeltaPts: float | None
    simulated: bool


def trend_of(samples: list[Sample], now_ms: int) -> tuple[Trend, float | None]:
    """Compare the latest percent with the value ~15 min earlier. +-5 points = steady band."""
    if len(samples) < 2:
        return "not_enough_data", None
    last = samples[-1]
    target = now_ms - TREND_LOOKBACK_MS
    earlier = [s for s in samples if s.t <= target]
    base = earlier[-1] if earlier else samples[0]
    if last.t - base.t < TREND_MIN_SPAN_MS:
        return "not_enough_data", None
    delta = round(last.percent - base.percent, 1)
    if delta >= TREND_THRESHOLD_PTS:
        return "increasing", delta
    if delta <= -TREND_THRESHOLD_PTS:
        return "decreasing", delta
    return "steady", delta


def _parse(member: str) -> Sample | None:
    try:
        d = json.loads(member)
        return Sample(
            t=int(d["t"]), percent=float(d["pct"]), level=d["lvl"], occupancy=int(d["occ"])
        )
    except (ValueError, KeyError, TypeError):
        return None


def read_history(
    client: redis.Redis, attraction_id: str, now_ms: int, minutes: int = 60, entries: int = 10
) -> History:
    since = now_ms - minutes * 60_000
    pipe = client.pipeline(transaction=False)
    pipe.zrangebyscore(f"crowd:hist:{attraction_id}", since, now_ms)
    pipe.zrevrangebyscore(
        f"occupancy:{attraction_id}",
        now_ms,
        now_ms - WINDOW_MS,
        start=0,
        num=entries,
        withscores=True,
    )
    pipe.hget(f"crowd:{attraction_id}", "simulated")
    raw, recent, simulated = pipe.execute()
    samples = [s for s in (_parse(m) for m in raw) if s is not None]
    samples.sort(key=lambda s: s.t)

    out_entries: list[Entry] = []
    for _member, score in recent:  # event ids are not returned
        t = int(score)
        after = next((s for s in samples if s.t >= t), None)
        level = after.level if after else (samples[-1].level if samples else None)
        out_entries.append(Entry(t=t, level=level))

    tr, delta = trend_of(samples, now_ms)
    return History(
        attractionId=attraction_id,
        samples=samples,
        entries=out_entries,
        trend=tr,
        trendDeltaPts=delta,
        simulated=simulated == "1",
    )
