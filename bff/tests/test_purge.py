"""Purge tool: the default dry run counts but changes nothing."""

import psycopg
import pytest
import redis

from app.clients import pg_conn
from app.config import get_settings
from app.purge import purge


@pytest.fixture
def r15():
    st = get_settings()
    r = redis.Redis(
        host=st.redis_host,
        port=st.redis_port,
        password=st.redis_password.get_secret_value() or None,
        db=15,
        decode_responses=True,
        socket_timeout=2,
    )
    try:
        r.ping()
    except redis.RedisError:
        pytest.skip("Redis not reachable (start the docker stack)")
    r.flushdb()
    yield r
    r.flushdb()


def _counts(conn):
    return (
        conn.execute("SELECT count(*) FROM scans").fetchone()[0],
        conn.execute("SELECT count(*) FROM outbox").fetchone()[0],
    )


def test_dry_run_counts_and_changes_nothing(r15):
    r15.sadd("crowd:attractions", "napier-museum")
    r15.zadd("occupancy:napier-museum", {"e1": 1, "e2": 2})
    r15.zadd("occupancy:sim:napier-museum", {"e1": 1})
    r15.hset("crowd:napier-museum", mapping={"level": "green"})
    try:
        conn_ctx = pg_conn()
        conn = conn_ctx.__enter__()
    except psycopg.Error:
        pytest.skip("Postgres not reachable (start the docker stack)")
    try:
        before = _counts(conn)
        s = purge(conn, r15)  # default: dry run
        assert s.dry_run is True
        assert s.redis_window_members == 1
        assert (
            "occupancy:sim:napier-museum" in s.redis_keys and "crowd:napier-museum" in s.redis_keys
        )
        assert "Dry run: nothing changed" in s.lines()[-1]
        assert _counts(conn) == before
        assert r15.zcard("occupancy:napier-museum") == 2 and r15.exists("crowd:napier-museum")
    finally:
        conn_ctx.__exit__(None, None, None)


def test_yes_purges_redis_simulated_members_only(r15, monkeypatch):
    """Redis side of --yes, against scratch DB 15. Postgres deletes are replaced by a fake
    connection so the live demo rows are never touched by the test suite."""

    class FakeConn:
        def __init__(self):
            self.sql = []

        def execute(self, sql, *a):
            self.sql.append(sql)

            class R:
                def fetchone(self_inner):
                    return (3,)

            return R()

        def transaction(self):
            import contextlib

            return contextlib.nullcontext()

    r15.sadd("crowd:attractions", "napier-museum")
    r15.zadd("occupancy:napier-museum", {"sim1": 1, "real1": 2})
    r15.zadd("occupancy:sim:napier-museum", {"sim1": 1})
    r15.hset("crowd:napier-museum", mapping={"level": "green"})
    r15.set("seen:sim1", "1")
    fake = FakeConn()
    s = purge(fake, r15, yes=True)
    assert s.dry_run is False and (s.scans, s.outbox) == (3, 3)
    assert any(q.startswith("DELETE FROM scans WHERE source = 'simulated'") for q in fake.sql)
    assert r15.zrange("occupancy:napier-museum", 0, -1) == ["real1"]
    assert not r15.exists("occupancy:sim:napier-museum") and not r15.exists("crowd:napier-museum")
    assert r15.exists("seen:sim1")  # dedupe markers kept
