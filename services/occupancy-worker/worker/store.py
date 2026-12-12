"""Redis side of the worker: idempotent event recording + sliding-window recompute.

Keys (the BFF reads crowd:{aid}; keep in sync with bff/app/crowd.py):
  seen:{eventId}            STRING  dedupe marker, SET NX, expires after 24 h
  occupancy:{aid}           ZSET    member = eventId, score = scannedAt (ms)
  occupancy:sim:{aid}       ZSET    same, simulated events only (for the SIMULATED label)
  crowd:{aid}               HASH    level, percent, occupancy, capacity, updated_at,
                                    last_event_at, confidence, simulated
  crowd:attractions         SET     attraction ids the worker has seen (for the 10 s tick)
  channel crowd.updates     PUBSUB  published when a level changes (BFF live push, next slice)

Idempotency: the dedupe marker and the ZADD happen in ONE Lua script. If the worker crashes
before committing the Kafka offset, the redelivered event finds the marker and is skipped;
it can never be marked "seen" without also being counted.
"""

from __future__ import annotations

import json
from dataclasses import dataclass

import redis

from worker.levels import confidence, next_level

WINDOW_MS = 45 * 60_000
SEEN_TTL_SECONDS = 24 * 3600
UPDATES_CHANNEL = "crowd.updates"

_RECORD_LUA = """
if redis.call('SET', KEYS[1], '1', 'NX', 'EX', ARGV[3]) then
  redis.call('ZADD', KEYS[2], ARGV[2], ARGV[1])
  if ARGV[4] == '1' then
    redis.call('ZADD', KEYS[3], ARGV[2], ARGV[1])
  end
  return 1
end
return 0
"""


@dataclass(frozen=True)
class CrowdSnapshot:
    attraction_id: str
    level: str
    percent: float
    occupancy: int
    capacity: int
    updated_at: int
    last_event_at: int
    confidence: str
    simulated: bool
    changed: bool


class Store:
    def __init__(self, client: redis.Redis, prefix: str = ""):
        self.r = client
        self.p = prefix
        self._record = client.register_script(_RECORD_LUA)

    def _k(self, key: str) -> str:
        return f"{self.p}{key}"

    def record(
        self, event_id: str, attraction_id: str, scanned_at_ms: int, simulated: bool
    ) -> bool:
        """Return True if this event is new (counted), False if it's a duplicate."""
        added = self._record(
            keys=[
                self._k(f"seen:{event_id}"),
                self._k(f"occupancy:{attraction_id}"),
                self._k(f"occupancy:sim:{attraction_id}"),
            ],
            args=[event_id, scanned_at_ms, SEEN_TTL_SECONDS, "1" if simulated else "0"],
        )
        if int(added) == 1:
            self.r.sadd(self._k("crowd:attractions"), attraction_id)
            return True
        return False

    def known_attractions(self) -> set[str]:
        return set(self.r.smembers(self._k("crowd:attractions")))

    def recompute(self, attraction_id: str, capacity: int, now_ms: int) -> CrowdSnapshot:
        """Trim the 45-minute window, count, apply hysteresis, write crowd:{aid}.
        One worker owns each attraction's partition, so read-then-write here doesn't race."""
        occ_key = self._k(f"occupancy:{attraction_id}")
        sim_key = self._k(f"occupancy:sim:{attraction_id}")
        crowd_key = self._k(f"crowd:{attraction_id}")
        cutoff = now_ms - WINDOW_MS

        pipe = self.r.pipeline(transaction=True)
        pipe.zremrangebyscore(occ_key, "-inf", f"({cutoff}")
        pipe.zremrangebyscore(sim_key, "-inf", f"({cutoff}")
        pipe.zcard(occ_key)
        pipe.zcard(sim_key)
        pipe.zrevrange(occ_key, 0, 0, withscores=True)
        pipe.hmget(crowd_key, "level", "last_event_at")
        _, _, occupancy, sim_count, newest, (prev_level, prev_last) = pipe.execute()

        last_event_at = int(newest[0][1]) if newest else int(prev_last or 0)
        ratio = occupancy / capacity
        level = next_level(prev_level if prev_level in ("green", "amber", "red") else None, ratio)
        snap = CrowdSnapshot(
            attraction_id=attraction_id,
            level=level,
            percent=round(ratio * 100, 1),
            occupancy=occupancy,
            capacity=capacity,
            updated_at=now_ms,
            last_event_at=last_event_at,
            confidence=confidence(occupancy, now_ms - last_event_at),
            simulated=sim_count > 0,
            changed=level != prev_level,
        )
        self.r.hset(
            crowd_key,
            mapping={
                "level": snap.level,
                "percent": snap.percent,
                "occupancy": snap.occupancy,
                "capacity": snap.capacity,
                "updated_at": snap.updated_at,
                "last_event_at": snap.last_event_at,
                "confidence": snap.confidence,
                "simulated": "1" if snap.simulated else "0",
            },
        )
        if snap.changed:
            self.r.publish(
                self._k(UPDATES_CHANNEL),
                json.dumps(
                    {
                        "attractionId": attraction_id,
                        "level": snap.level,
                        "percent": snap.percent,
                        "occupancy": snap.occupancy,
                        "updatedAt": snap.updated_at,
                        "confidence": snap.confidence,
                        "simulated": snap.simulated,
                    }
                ),
            )
        return snap
