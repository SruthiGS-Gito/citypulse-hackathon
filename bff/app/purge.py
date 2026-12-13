"""Remove simulated crowd data (source='simulated') from Postgres and Redis.

Dry run by default: it only counts. With yes=True it deletes, in one Postgres transaction:
- scans rows with source = 'simulated'
- outbox rows whose event says source = simulated (v1) or simulated = true (pre-contract rows)
and in Redis, per attraction: the simulated members of the occupancy window, the simulated
set, the crowd hash and its history (the worker recomputes the level on its next tick), plus
the simulated-latency and pipeline-timing metrics.

Not touched: passes (simulated passes stay, marked used; they hold no personal data), Kafka
(events already published stay in the topic; deletes on the outbox are not re-published),
and dedupe markers (seen:*), so an old simulated event can never be counted again.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import psycopg
import redis

# simulated outbox rows: v1 events say source = simulated; older ones say simulated = true
COUNT_OUTBOX = (
    "SELECT count(*) FROM outbox "
    "WHERE payload->>'source' = 'simulated' OR payload->>'simulated' = 'true'"
)
DELETE_OUTBOX = (
    "DELETE FROM outbox WHERE payload->>'source' = 'simulated' OR payload->>'simulated' = 'true'"
)


@dataclass
class PurgeSummary:
    dry_run: bool
    scans: int = 0
    outbox: int = 0
    redis_window_members: int = 0
    redis_keys: list[str] = field(default_factory=list)

    def lines(self) -> list[str]:
        verb = "Would delete" if self.dry_run else "Deleted"
        return [
            f"{verb} {self.scans} scans rows (source = 'simulated')",
            f"{verb} {self.outbox} outbox rows (simulated events)",
            f"{verb} {self.redis_window_members} simulated entries from Redis occupancy windows",
            f"{verb} {len(self.redis_keys)} Redis keys: "
            + (
                ", ".join(sorted(self.redis_keys)[:8]) + (" …" if len(self.redis_keys) > 8 else "")
                if self.redis_keys
                else "none"
            ),
            "Kept: passes, published Kafka events, dedupe markers (seen:*), real gate scans.",
            "Dry run: nothing changed. Run again with --yes to delete."
            if self.dry_run
            else "Done.",
        ]


def purge(conn: psycopg.Connection, r: redis.Redis, *, yes: bool = False) -> PurgeSummary:
    out = PurgeSummary(dry_run=not yes)
    out.scans = conn.execute("SELECT count(*) FROM scans WHERE source = 'simulated'").fetchone()[0]
    out.outbox = conn.execute(COUNT_OUTBOX).fetchone()[0]

    aids = sorted(r.smembers("crowd:attractions"))
    plan: list[tuple[str, list[str]]] = []
    for aid in aids:
        sim = list(r.zrange(f"occupancy:sim:{aid}", 0, -1))
        out.redis_window_members += len(sim)
        plan.append((aid, sim))
        for k in (f"occupancy:sim:{aid}", f"crowd:{aid}", f"crowd:hist:{aid}"):
            if r.exists(k):
                out.redis_keys.append(k)
    for k in ("metrics:scan_hist_sim", "metrics:pipeline_ms"):
        if r.exists(k):
            out.redis_keys.append(k)

    if not yes:
        return out
    with conn.transaction():
        conn.execute("DELETE FROM scans WHERE source = 'simulated'")
        conn.execute(DELETE_OUTBOX)
    pipe = r.pipeline(transaction=False)
    for aid, sim in plan:
        if sim:
            pipe.zrem(f"occupancy:{aid}", *sim)
    if out.redis_keys:
        pipe.delete(*out.redis_keys)
    pipe.execute()
    return out
