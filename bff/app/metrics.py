"""Scan metrics in Redis for the System Intelligence demo screen.

  metrics:scans     HASH  total, accepted, rejected, simulated_accepted, reason:<CODE>
  metrics:scan_ms   LIST  newest-first server-side latency of real scans (ms), last 500
  metrics:scan_hist HASH  latency histogram of real scans: b:<le seconds> (non-cumulative
                          bucket counts), sum_ms, count; exposed as a Prometheus histogram
  metrics:scan_hist_sim HASH  same histogram for simulated entries (demo rush), kept apart
  metrics:cache     HASH  <cache>:hit / <cache>:miss  (cache = crowd | content)
  metrics:pipeline_ms LIST newest-first JSON {ms, sim, t} written by the worker: scan
                          accepted -> crowd level updated
  demo:slow_gate    STRING  present = demo "slow gate" on (+200 ms per validation), TTL 15 min

Metric writes never break a scan: Redis errors are logged and ignored.
No tokens, pass ids or holder ids are stored here.
"""

from __future__ import annotations

import json
import logging
import math

import redis

log = logging.getLogger("citypulse.metrics")

SCANS = "metrics:scans"
LATENCY = "metrics:scan_ms"
HIST = "metrics:scan_hist"
SIM_HIST = "metrics:scan_hist_sim"
DLQ = "metrics:dlq"  # written by the worker: reason -> dead-lettered events
PIPELINE = "metrics:pipeline_ms"
SLOW_GATE = "demo:slow_gate"
SLOW_GATE_DELAY_S = 0.2
SLOW_GATE_TTL_S = 15 * 60
CACHE = "metrics:cache"
KEEP = 500
# Upper bounds in seconds. 0.15 is a bucket edge so the 150 ms alert is exact.
BUCKETS = (0.005, 0.01, 0.025, 0.05, 0.1, 0.15, 0.25, 0.5, 1.0, 2.5)


def bucket_of(seconds: float) -> str:
    """Field name of the first bucket whose upper bound holds this value ("+Inf" if none)."""
    for le in BUCKETS:
        if seconds <= le:
            return f"b:{le}"
    return "b:+Inf"


def record_scan(client: redis.Redis, accepted: bool, code: str | None, ms: float | None) -> None:
    try:
        pipe = client.pipeline(transaction=False)
        pipe.hincrby(SCANS, "total", 1)
        pipe.hincrby(SCANS, "accepted" if accepted else "rejected", 1)
        if code:
            pipe.hincrby(SCANS, f"reason:{code}", 1)
        if ms is not None:
            pipe.lpush(LATENCY, f"{ms:.1f}")
            pipe.ltrim(LATENCY, 0, KEEP - 1)
            pipe.hincrby(HIST, bucket_of(ms / 1000), 1)
            pipe.hincrbyfloat(HIST, "sum_ms", ms)
            pipe.hincrby(HIST, "count", 1)
        pipe.execute()
    except redis.RedisError:
        log.warning("metrics write failed (ignored)")


def record_simulated(client: redis.Redis, admitted: int) -> None:
    try:
        pipe = client.pipeline(transaction=False)
        pipe.hincrby(SCANS, "total", admitted)
        pipe.hincrby(SCANS, "accepted", admitted)
        pipe.hincrby(SCANS, "simulated_accepted", admitted)
        pipe.execute()
    except redis.RedisError:
        log.warning("metrics write failed (ignored)")


def record_sim_latency(client: redis.Redis, ms: float) -> None:
    """Validation time of one simulated entry (same sign/verify/admit code as a gate scan)."""
    try:
        pipe = client.pipeline(transaction=False)
        pipe.hincrby(SIM_HIST, bucket_of(ms / 1000), 1)
        pipe.hincrbyfloat(SIM_HIST, "sum_ms", ms)
        pipe.hincrby(SIM_HIST, "count", 1)
        pipe.execute()
    except redis.RedisError:
        log.warning("metrics write failed (ignored)")


def slow_gate_remaining(client: redis.Redis) -> int | None:
    """Seconds until the demo slow gate switches itself off, or None if it is off."""
    try:
        ttl = client.ttl(SLOW_GATE)
    except redis.RedisError:
        return None
    return ttl if ttl and ttl > 0 else None


def set_slow_gate(client: redis.Redis, on: bool) -> int | None:
    if on:
        client.set(SLOW_GATE, "1", ex=SLOW_GATE_TTL_S)
        return SLOW_GATE_TTL_S
    client.delete(SLOW_GATE)
    return None


def read_cache(client: redis.Redis) -> dict:
    raw = client.hgetall(CACHE)
    out = {}
    for name in ("content", "crowd"):
        hit, miss = int(raw.get(f"{name}:hit", 0)), int(raw.get(f"{name}:miss", 0))
        out[name] = {
            "hit": hit,
            "miss": miss,
            "ratio": round(hit / (hit + miss), 3) if hit + miss else None,
        }
    return out


def read_pipeline(client: redis.Redis) -> dict:
    items = []
    for x in client.lrange(PIPELINE, 0, 199):
        try:
            items.append(json.loads(x))
        except ValueError:
            continue
    ms = [float(i["ms"]) for i in items if "ms" in i]
    return {
        "lastMs": ms[0] if ms else None,
        "lastAt": items[0].get("t") if items else None,
        "p50": percentile(ms, 50),
        "p95": percentile(ms, 95),
        "samples": len(ms),
        "simulatedShare": round(sum(1 for i in items if i.get("sim")) / len(items), 3)
        if items
        else None,
    }


def record_cache(client: redis.Redis, hits: dict[str, int], misses: dict[str, int]) -> None:
    """Count cache-aside hits and misses, e.g. record_cache(r, {"crowd": 3}, {"crowd": 9})."""
    try:
        pipe = client.pipeline(transaction=False)
        for name, n in hits.items():
            if n:
                pipe.hincrby(CACHE, f"{name}:hit", n)
        for name, n in misses.items():
            if n:
                pipe.hincrby(CACHE, f"{name}:miss", n)
        pipe.execute()
    except redis.RedisError:
        log.warning("metrics write failed (ignored)")


def percentile(values: list[float], q: float) -> float | None:
    """Nearest-rank percentile (q in 0..100)."""
    if not values:
        return None
    ordered = sorted(values)
    rank = max(1, math.ceil(q / 100 * len(ordered)))
    return ordered[rank - 1]


def read(client: redis.Redis) -> dict:
    pipe = client.pipeline(transaction=False)
    pipe.hgetall(SCANS)
    pipe.lrange(LATENCY, 0, KEEP - 1)
    raw, lat = pipe.execute()
    ms = [float(x) for x in lat]
    by_reason = {
        k.removeprefix("reason:"): int(v) for k, v in raw.items() if k.startswith("reason:")
    }
    return {
        "total": int(raw.get("total", 0)),
        "accepted": int(raw.get("accepted", 0)),
        "rejected": int(raw.get("rejected", 0)),
        "simulatedAccepted": int(raw.get("simulated_accepted", 0)),
        "byReason": by_reason,
        "latency": {"p50": percentile(ms, 50), "p95": percentile(ms, 95), "samples": len(ms)},
    }
