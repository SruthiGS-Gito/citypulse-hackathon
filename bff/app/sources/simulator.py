"""The simulator: today's demo behaviour (rush, scenario) behind the SourceAdapter interface."""

from __future__ import annotations

import time
import uuid
from collections.abc import Callable
from datetime import UTC, datetime
from typing import ClassVar

import redis

from app import metrics, qr, tickets
from app.clients import pg_conn
from app.config import get_settings
from app.sources.base import EventSource


class SimulatorAdapter:
    """Creates throwaway passes for the current slot and admits each through the real path:
    sign the token, verify it, check venue and slot, then one transaction (scan + outbox).
    Every entry is source="simulated", so the UI labels it."""

    name: ClassVar[str] = "simulator"
    event_source: ClassVar[EventSource] = "simulated"
    labelled_simulated: ClassVar[bool] = True

    def __init__(self, before_each: Callable[[redis.Redis], None] | None = None):
        # hook for the demo "slow gate" (adds latency inside the timed section)
        self._before_each = before_each

    def ingest(
        self,
        attraction_id: str,
        count: int,
        *,
        gate_id: str,
        redis_client: redis.Redis | None = None,
    ) -> int:
        secret = get_settings().qr_signing_secret.get_secret_value().encode()
        now = datetime.now(UTC)
        start = now.astimezone(tickets.IST).replace(minute=0, second=0, microsecond=0)
        start_utc, end_utc = tickets.validate_slot(start, now)
        sim_holder = str(uuid.uuid4())  # one throwaway holder per burst, no person behind it
        admitted = 0
        with pg_conn() as conn:
            for _ in range(count):
                row = tickets.create_pass(conn, sim_holder, attraction_id, start_utc, end_utc)
                token, _exp = qr.sign(
                    secret,
                    pass_id=row.id,
                    attraction_id=row.attraction_id,
                    slot_start=int(row.slot_start.timestamp()),
                    slot_end=int(row.slot_end.timestamp()),
                )
                t_entry = time.perf_counter()
                if redis_client is not None and self._before_each:
                    self._before_each(redis_client)
                claims = qr.verify(secret, token)
                if claims.aid != attraction_id or not tickets.in_entry_window(
                    claims, int(time.time())
                ):
                    continue
                tickets.admit(conn, claims, gate_id=gate_id, source=self.event_source)
                admitted += 1
                if redis_client is not None:  # validation time, source="simulated" series
                    metrics.record_sim_latency(redis_client, (time.perf_counter() - t_entry) * 1000)
        return admitted
