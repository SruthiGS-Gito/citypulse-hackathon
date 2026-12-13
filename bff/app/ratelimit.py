"""Token-bucket rate limiting in Redis (SPEC §6).

A bucket holds up to `capacity` tokens and refills at `rate` tokens per second. Each
request takes one token; an empty bucket means HTTP 429. The whole read-refill-take step
runs as ONE Lua script, so concurrent requests can't both take the last token.
Time comes from Redis (TIME), so every BFF instance shares one clock.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import redis

_LUA = """
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local rate = tonumber(ARGV[2])
local t = redis.call('TIME')
local now = tonumber(t[1]) + tonumber(t[2]) / 1000000
local b = redis.call('HMGET', key, 'tokens', 'ts')
local tokens = tonumber(b[1]) or capacity
local ts = tonumber(b[2]) or now
tokens = math.min(capacity, tokens + math.max(0, now - ts) * rate)
local allowed = 0
if tokens >= 1 then
  tokens = tokens - 1
  allowed = 1
end
redis.call('HSET', key, 'tokens', tostring(tokens), 'ts', tostring(now))
redis.call('PEXPIRE', key, math.ceil(capacity / rate * 1000) + 1000)
return {allowed, tostring(tokens)}
"""


@dataclass(frozen=True)
class Bucket:
    name: str
    capacity: int
    rate_per_sec: float


# Scan endpoint: per gate and per client IP (SPEC: capacity 20, refill 10/s).
SCAN_PER_GATE = Bucket("scan:gate", 20, 10.0)
SCAN_PER_IP = Bucket("scan:ip", 40, 20.0)
# Pass purchase: per holder and per client IP. Low, since a person buys few passes.
PASS_PER_HOLDER = Bucket("pass:holder", 5, 0.2)
PASS_PER_IP = Bucket("pass:ip", 20, 1.0)
# Demo "Simulate rush": a few bursts, then one per 10 s.
RUSH_PER_IP = Bucket("rush:ip", 5, 0.1)
# Crowd reports: a few per client IP, then one a minute (the per-visitor 30-min rule is separate).
REPORT_PER_IP = Bucket("report:ip", 5, 1 / 60)


class RateLimiter:
    def __init__(self, client: redis.Redis, prefix: str = "rl"):
        self._script = client.register_script(_LUA)
        self._prefix = prefix

    def take(self, bucket: Bucket, subject: str) -> tuple[bool, int]:
        """Return (allowed, retry_after_seconds)."""
        allowed, tokens = self._script(
            keys=[f"{self._prefix}:{bucket.name}:{subject}"],
            args=[bucket.capacity, bucket.rate_per_sec],
        )
        if int(allowed) == 1:
            return True, 0
        return False, max(1, math.ceil((1 - float(tokens)) / bucket.rate_per_sec))
