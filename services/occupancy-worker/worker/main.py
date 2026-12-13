"""Consume gate.scans from Redpanda and keep crowd levels in Redis up to date.

Run (from services/occupancy-worker):  ../../hackathon-env/Scripts/python -m worker.main

- Consumer group "occupancy-worker". Message key = attraction id, so each attraction's
  events arrive in order on one partition (FIFO per attraction).
- Offsets are committed only AFTER Redis is updated (at-least-once delivery); the Lua
  dedupe in store.py turns that into effectively-once counting.
- Every 10 s, every known attraction is recomputed, so the 45-minute window slides even
  when no new scans arrive, and the BFF can tell a live worker from a dead one.
"""

from __future__ import annotations

import json
import logging
import signal
import time
from collections.abc import Callable
from pathlib import Path

import redis
from confluent_kafka import Consumer, KafkaError, Producer
from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from pymongo import MongoClient
from pymongo.errors import PyMongoError

from worker.events import Invalid, Skip, parse
from worker.logs import configure_logging
from worker.store import Store

REPO_ROOT = Path(__file__).resolve().parents[3]
TOPIC = "gate.scans"
DLQ_TOPIC = "gate.scans.dlq"
TICK_SECONDS = 10
CAPACITY_REFRESH_SECONDS = 60

log = logging.getLogger("citypulse.worker")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=REPO_ROOT / ".env", extra="ignore", hide_input_in_errors=True
    )
    kafka_brokers: str = "localhost:19092"
    redis_host: str = "127.0.0.1"
    redis_port: int = 6379
    redis_password: SecretStr = SecretStr("")
    mongo_host: str = "127.0.0.1"
    mongo_port: int = 27017
    mongo_root_user: str = "citypass"
    mongo_root_password: SecretStr = SecretStr("")
    mongo_db: str = "citypass"


def load_capacities(s: Settings) -> dict[str, int]:
    """Capacities from Mongo; if Mongo is down, the seed file (same ILLUSTRATIVE numbers)."""
    try:
        client: MongoClient = MongoClient(
            host=s.mongo_host,
            port=s.mongo_port,
            username=s.mongo_root_user,
            password=s.mongo_root_password.get_secret_value(),
            authSource="admin",
            serverSelectionTimeoutMS=2000,
        )
        caps = {
            d["_id"]: int(d["capacity"])
            for d in client[s.mongo_db]["attractions"].find({}, {"capacity": 1})
        }
        if caps:
            return caps
    except PyMongoError:
        log.warning("mongo unavailable; using capacities from data/attractions.json")
    raw = json.loads((REPO_ROOT / "data" / "attractions.json").read_text(encoding="utf-8"))
    return {a["id"]: int(a["capacity"]) for a in raw["attractions"]}


def run() -> None:
    configure_logging()
    s = Settings()
    store = Store(
        redis.Redis(
            host=s.redis_host,
            port=s.redis_port,
            password=s.redis_password.get_secret_value() or None,
            decode_responses=True,
        )
    )
    capacities = load_capacities(s)
    caps_loaded = time.monotonic()

    consumer = Consumer(
        {
            "bootstrap.servers": s.kafka_brokers,
            "group.id": "occupancy-worker",
            "auto.offset.reset": "earliest",
            "enable.auto.commit": False,
            # Redpanda listens on IPv4; without this, "localhost" tries ::1 first (~2 s delay).
            "broker.address.family": "v4",
        }
    )
    consumer.subscribe([TOPIC])
    producer = Producer({"bootstrap.servers": s.kafka_brokers, "broker.address.family": "v4"})

    def dead_letter(reason: str, detail: str, key: bytes | None, value: bytes | None) -> None:
        producer.produce(DLQ_TOPIC, key=key, value=dlq_record(reason, detail, key, value))
        producer.flush(5)

    stopping = False

    def _stop(*_: object) -> None:
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGINT, _stop)
    signal.signal(signal.SIGTERM, _stop)
    log.info("worker started: topic=%s attractions=%d", TOPIC, len(capacities))

    last_tick = 0.0
    try:
        while not stopping:
            msg = consumer.poll(1.0)
            if msg is not None:
                if msg.error():
                    if msg.error().code() != KafkaError._PARTITION_EOF:
                        log.error("kafka error: %s", msg.error())
                else:
                    handle(store, capacities, msg.key(), msg.value(), dead_letter)
                    consumer.commit(message=msg, asynchronous=False)

            now = time.monotonic()
            if now - caps_loaded > CAPACITY_REFRESH_SECONDS:
                capacities, caps_loaded = load_capacities(s), now
            if now - last_tick >= TICK_SECONDS:
                tick(store, capacities)
                last_tick = now
    finally:
        consumer.close()
        log.info("worker stopped")


def dlq_record(reason: str, detail: str, key: bytes | None, value: bytes | None) -> bytes:
    """What goes to gate.scans.dlq: the reason plus the original message (truncated)."""
    raw = (value or b"")[:4096].decode("utf-8", "replace")
    return json.dumps(
        {
            "reason": reason,
            "detail": detail,
            "key": key.decode("utf-8", "replace") if key else None,
            "value": raw,
            "contract": "gate-scan.v1",
            "deadLetteredAt": int(time.time() * 1000),
        }
    ).encode()


DeadLetter = Callable[[str, str, bytes | None, bytes | None], None]


def handle(
    store: Store,
    capacities: dict[str, int],
    key: bytes | None,
    value: bytes | None,
    dead_letter: DeadLetter,
) -> None:
    try:
        ev = parse(key, value)
    except Skip as why:
        log.info("skipped message: %s", why)
        return
    except Invalid as bad:
        dead_letter(bad.reason, bad.detail, key, value)
        store.record_dlq(bad.reason)
        log.warning("invalid event sent to %s reason=%s %s", DLQ_TOPIC, bad.reason, bad.detail)
        return
    extra = {"requestId": ev.request_id}
    capacity = capacities.get(ev.attraction_id)
    if capacity is None:
        dead_letter("UNKNOWN_ATTRACTION", ev.attraction_id, key, value)
        store.record_dlq("UNKNOWN_ATTRACTION")
        log.warning("unknown attraction %s sent to %s", ev.attraction_id, DLQ_TOPIC, extra=extra)
        return
    if not store.record(ev.event_id, ev.attraction_id, ev.scanned_at_ms, ev.simulated):
        log.info("duplicate event ignored attraction=%s", ev.attraction_id, extra=extra)
        return
    snap = store.recompute(ev.attraction_id, capacity, int(time.time() * 1000))
    pipeline_ms = store.record_pipeline(
        ev.attraction_id, ev.scanned_at_ms, int(time.time() * 1000), ev.simulated
    )
    log.info(
        "scan counted attraction=%s source=%s occupancy=%d level=%s%s pipeline_ms=%d",
        snap.attraction_id,
        ev.source,
        snap.occupancy,
        snap.level,
        " (changed)" if snap.changed else "",
        pipeline_ms,
        extra=extra,
    )


def tick(store: Store, capacities: dict[str, int]) -> None:
    now_ms = int(time.time() * 1000)
    for aid in store.known_attractions():
        if aid in capacities:
            store.recompute(aid, capacities[aid], now_ms)


if __name__ == "__main__":
    run()
