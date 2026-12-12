"""Connections to Postgres, Redis and MongoDB, created lazily from Settings.

Postgres: one short-lived connection per request (no pool package installed; fine at demo
scale, a pool is listed in the scaling slides). Every query uses %s parameters.
"""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from functools import lru_cache

import psycopg
import redis
from pymongo import MongoClient
from pymongo.database import Database

from app.config import get_settings


@contextmanager
def pg_conn() -> Iterator[psycopg.Connection]:
    s = get_settings()
    conn = psycopg.connect(
        host=s.postgres_host,
        port=s.postgres_port,
        user=s.postgres_user,
        password=s.postgres_password.get_secret_value(),
        dbname=s.postgres_db,
        connect_timeout=3,
        application_name="citypulse-bff",
    )
    try:
        yield conn
    finally:
        conn.close()


@lru_cache(maxsize=1)
def redis_client() -> redis.Redis:
    s = get_settings()
    return redis.Redis(
        host=s.redis_host,
        port=s.redis_port,
        password=s.redis_password.get_secret_value() or None,
        decode_responses=True,
        socket_timeout=2,
        socket_connect_timeout=2,
    )


@lru_cache(maxsize=1)
def mongo_db() -> Database:
    s = get_settings()
    client: MongoClient = MongoClient(
        host=s.mongo_host,
        port=s.mongo_port,
        username=s.mongo_root_user,
        password=s.mongo_root_password.get_secret_value(),
        authSource="admin",
        serverSelectionTimeoutMS=2000,
        tz_aware=True,
    )
    return client[s.mongo_db]
