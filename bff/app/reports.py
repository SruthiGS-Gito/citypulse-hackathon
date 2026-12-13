"""Crowd reports from visitors ("Report crowd", D19 / D36).

Privacy rules, all enforced here or in the endpoint:
- A report is ONE word: quiet / busy / packed. No photo is taken, uploaded or stored; no free
  text, no location, no client time. The request model forbids extra fields, so a client that
  sends a photo, coordinates or a timestamp gets 422 and nothing is kept.
- Time is the server's clock when the report arrives (receivedAt).
- Stored per report: a random report id, the level, receivedAt, source="visitor_report".
  Never the holder id: the per-visitor limit key is an HMAC-SHA256 of holder + place.
- Each report expires 45 minutes after receivedAt; readers never see older ones.
- Rate limits: token bucket per client IP (endpoint), and one report per visitor per place
  per 30 minutes (claim below).
- Reports are shown NEXT TO the gate-scan level ("Visitors say"), not mixed into it (D36).
"""

from __future__ import annotations

import hashlib
import hmac
import json
import time
import uuid
from dataclasses import dataclass
from typing import Literal, Protocol

import redis

ReportWord = Literal["quiet", "busy", "packed"]
WORD_LEVEL: dict[str, str] = {"quiet": "green", "busy": "amber", "packed": "red"}
SOURCE = "visitor_report"
EXPIRY_S = 45 * 60
PER_VISITOR_WINDOW_S = 30 * 60


@dataclass(frozen=True)
class Report:
    reportId: str
    word: str
    level: str
    receivedAt: float  # server epoch seconds
    source: str = SOURCE

    @property
    def expiresAt(self) -> float:
        return self.receivedAt + EXPIRY_S


class ReportStore(Protocol):
    def claim(self, key: str, ttl_s: int) -> bool:
        """True if the key was free (and is now taken for ttl_s)."""

    def add(self, attraction_id: str, report: Report) -> None: ...

    def recent(self, attraction_id: str, now: float) -> list[Report]:
        """Unexpired reports, newest first."""


def visitor_key(holder: str, attraction_id: str, secret: bytes) -> str:
    """Rate-limit key that can't be turned back into the device id (keyed HMAC-SHA256)."""
    digest = hmac.new(secret, f"{holder}:{attraction_id}".encode(), hashlib.sha256).hexdigest()
    return f"report:once:{digest}"


def make_report(word: str, now: float | None = None) -> Report:
    return Report(
        reportId=str(uuid.uuid4()),
        word=word,
        level=WORD_LEVEL[word],
        receivedAt=time.time() if now is None else now,
    )


def summarise(reports: list[Report]) -> str | None:
    """Most common level among recent reports; a tie goes to the busier level (safer advice)."""
    if not reports:
        return None
    rank = {"green": 1, "amber": 2, "red": 3}
    counts: dict[str, int] = {}
    for r in reports:
        counts[r.level] = counts.get(r.level, 0) + 1
    return max(counts, key=lambda lv: (counts[lv], rank[lv]))


class RedisReportStore:
    """One sorted set per place (score = receivedAt). The key expires 45 min after the last add."""

    def __init__(self, client: redis.Redis):
        self._r = client

    @staticmethod
    def _key(attraction_id: str) -> str:
        return f"reports:{attraction_id}"

    def claim(self, key: str, ttl_s: int) -> bool:
        return bool(self._r.set(key, "1", nx=True, ex=ttl_s))

    def add(self, attraction_id: str, report: Report) -> None:
        member = json.dumps(
            {
                "reportId": report.reportId,
                "word": report.word,
                "level": report.level,
                "receivedAt": report.receivedAt,
                "source": report.source,
            },
            separators=(",", ":"),
        )
        key = self._key(attraction_id)
        pipe = self._r.pipeline()
        pipe.zadd(key, {member: report.receivedAt})
        pipe.zremrangebyscore(key, "-inf", report.receivedAt - EXPIRY_S)
        pipe.expire(key, EXPIRY_S)
        pipe.execute()

    def recent(self, attraction_id: str, now: float) -> list[Report]:
        raw = self._r.zrevrangebyscore(self._key(attraction_id), "+inf", now - EXPIRY_S)
        out = []
        for m in raw:
            d = json.loads(m)
            out.append(
                Report(d["reportId"], d["word"], d["level"], float(d["receivedAt"]), d["source"])
            )
        return out
