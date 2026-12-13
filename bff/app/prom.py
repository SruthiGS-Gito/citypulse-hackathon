"""Prometheus text exposition (format 0.0.4) for GET /metrics, written by hand to avoid a
new dependency. Values come from the Redis counters in app/metrics.py and the live crowd
hashes, so every BFF process reports the same numbers. Counts only: no tokens, pass ids,
holder ids or anything personal.
"""

from __future__ import annotations

import math
import time

import redis

from app import metrics
from app.crowd import CrowdState

CONTENT_TYPE = "text/plain; version=0.0.4; charset=utf-8"


def _esc(v: str) -> str:
    return v.replace("\\", "\\\\").replace("\n", "\\n").replace('"', '\\"')


def _num(x: float) -> str:
    if math.isinf(x):
        return "+Inf" if x > 0 else "-Inf"
    return repr(float(x)) if not float(x).is_integer() else str(int(x))


def render(client: redis.Redis, crowd: dict[str, CrowdState], now_ms: int | None = None) -> str:
    """Raises redis.RedisError if Redis is down; the endpoint turns that into a 503."""
    now_ms = now_ms or int(time.time() * 1000)
    pipe = client.pipeline(transaction=False)
    pipe.hgetall(metrics.SCANS)
    pipe.hgetall(metrics.HIST)
    pipe.hgetall(metrics.CACHE)
    pipe.hgetall(metrics.SIM_HIST)
    pipe.hgetall(metrics.DLQ)
    scans, hist, cache, sim_hist, dlq = pipe.execute()
    out: list[str] = []

    def head(name: str, kind: str, help_: str) -> None:
        out.append(f"# HELP {name} {help_}")
        out.append(f"# TYPE {name} {kind}")

    head(
        "citypulse_scan_latency_seconds",
        "histogram",
        "Server-side scan validation time; source=gate (real scans) or simulated (demo rush).",
    )
    for source, h in (("gate", hist), ("simulated", sim_hist)):
        cum = 0
        for le in [*metrics.BUCKETS, math.inf]:
            key = "b:+Inf" if math.isinf(le) else f"b:{le}"
            cum += int(h.get(key, 0))
            out.append(
                f'citypulse_scan_latency_seconds_bucket{{source="{source}",le="{_num(le)}"}} {cum}'
            )
        total_s = _num(float(h.get("sum_ms", 0)) / 1000)
        out.append(f'citypulse_scan_latency_seconds_sum{{source="{source}"}} {total_s}')
        count = int(h.get("count", 0))
        out.append(f'citypulse_scan_latency_seconds_count{{source="{source}"}} {count}')

    head(
        "citypulse_dlq_events_total",
        "counter",
        "gate.scans events that broke contract gate-scan.v1, sent to gate.scans.dlq, by reason.",
    )
    for reason, n in sorted(dlq.items()):
        out.append(f'citypulse_dlq_events_total{{reason="{_esc(reason)}"}} {int(n)}')
    head("citypulse_scans_total", "counter", "Gate scan validations by result and reason code.")
    reasons = {
        k.removeprefix("reason:"): int(v) for k, v in scans.items() if k.startswith("reason:")
    }
    real_accepted = int(scans.get("accepted", 0)) - int(scans.get("simulated_accepted", 0))
    out.append(f'citypulse_scans_total{{result="accepted",reason="OK"}} {max(0, real_accepted)}')
    for code, n in sorted(reasons.items()):
        out.append(f'citypulse_scans_total{{result="rejected",reason="{_esc(code)}"}} {n}')

    head("citypulse_simulated_entries_total", "counter", "Entries admitted by the demo simulator.")
    out.append(f"citypulse_simulated_entries_total {int(scans.get('simulated_accepted', 0))}")

    head("citypulse_cache_requests_total", "counter", "Cache-aside lookups by cache and result.")
    for name in ("content", "crowd"):
        for result in ("hit", "miss"):
            out.append(
                f'citypulse_cache_requests_total{{cache="{name}",result="{result}"}} '
                f"{int(cache.get(f'{name}:{result}', 0))}"
            )

    live = {aid: st for aid, st in crowd.items() if st.status != "NO_RECENT_DATA" and st.updatedAt}
    head(
        "citypulse_crowd_data_age_seconds",
        "gauge",
        "Seconds since the worker last updated this attraction.",
    )
    for aid, st in sorted(live.items()):
        age = _num((now_ms - st.updatedAt) / 1000)
        out.append(f'citypulse_crowd_data_age_seconds{{attraction="{_esc(aid)}"}} {age}')
    head("citypulse_attractions_with_crowd_data", "gauge", "Attractions with recent crowd data.")
    out.append(f"citypulse_attractions_with_crowd_data {len(live)}")
    head(
        "citypulse_crowd_newest_data_age_seconds",
        "gauge",
        "Age of the freshest crowd value (+Inf if none).",
    )
    newest = min(((now_ms - st.updatedAt) / 1000 for st in live.values()), default=math.inf)
    out.append(f"citypulse_crowd_newest_data_age_seconds {_num(newest)}")
    return "\n".join(out) + "\n"
