"""Passes (timed tickets) and gate scans: the Postgres side of the hero flow.

Slots: 1-hour windows starting on the hour, Indian Standard Time (UTC+05:30, no DST).
Entry is allowed from 15 minutes before slot start until slot end.

Single use: the scan transaction does
    UPDATE passes SET status='used' ... WHERE id=%s AND status='booked'
which row-locks the pass. A second concurrent scan waits for the lock, then sees
status='used' and updates 0 rows. The unique index scans(pass_id) is a second guard.
The scan row and the outbox row are written in the SAME transaction: no admission without
an event, no event without an admission.
"""

from __future__ import annotations

import secrets
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta, timezone

import psycopg
from psycopg import errors
from psycopg.types.json import Jsonb

from app.obs import request_id
from app.qr import Claims

IST = timezone(timedelta(hours=5, minutes=30), "IST")
SLOT_LENGTH = timedelta(hours=1)
EARLY_ENTRY = timedelta(minutes=15)
BOOKING_HORIZON = timedelta(days=7)
TOPIC = "gate.scans"
# docs/contracts/gate-scan.v1.json, field "source"
SOURCES = ("simulated", "gate_scan", "partner_api", "visitor_report")
EVENT_TYPE = "GateScanAccepted"


class Rejected(Exception):
    """A business-rule rejection with a stable reason code and HTTP status."""

    def __init__(self, code: str, status: int, message: str):
        super().__init__(code)
        self.code, self.status, self.message = code, status, message


# ---------- Slots ----------


def validate_slot(slot_start: datetime, now: datetime) -> tuple[datetime, datetime]:
    if slot_start.tzinfo is None:
        raise Rejected("BAD_SLOT", 422, "slotStart must include a timezone offset")
    local = slot_start.astimezone(IST)
    if (local.minute, local.second, local.microsecond) != (0, 0, 0):
        raise Rejected("BAD_SLOT", 422, "Slots start on the hour (IST)")
    start = local.astimezone(UTC)
    end = start + SLOT_LENGTH
    if end <= now:
        raise Rejected("BAD_SLOT", 422, "That slot has already ended")
    if start > now + BOOKING_HORIZON:
        raise Rejected("BAD_SLOT", 422, "Slots can be booked up to 7 days ahead")
    return start, end


def in_entry_window(claims: Claims, now_s: int) -> bool:
    return claims.ss - int(EARLY_ENTRY.total_seconds()) <= now_s <= claims.se


# ---------- Passes ----------


@dataclass(frozen=True)
class PassRow:
    id: str
    holder_id: str
    attraction_id: str
    slot_start: datetime
    slot_end: datetime
    status: str
    payment_ref: str
    amount_paise: int


def create_pass(
    conn: psycopg.Connection, holder_id: str, attraction_id: str, start: datetime, end: datetime
) -> PassRow:
    """Demo payment: a DEMO- reference is recorded and no money moves (amount 0)."""
    row = conn.execute(
        "INSERT INTO passes (id, holder_id, attraction_id, slot_start, slot_end, "
        "payment_ref, amount_paise) VALUES (%s, %s, %s, %s, %s, %s, 0) "
        "RETURNING id::text, holder_id::text, attraction_id, slot_start, slot_end, status, "
        "payment_ref, amount_paise",
        (uuid.uuid4(), holder_id, attraction_id, start, end, f"DEMO-{secrets.token_hex(6)}"),
    ).fetchone()
    conn.commit()
    return PassRow(*row)


def get_pass(conn: psycopg.Connection, pass_id: str, holder_id: str) -> PassRow | None:
    row = conn.execute(
        "SELECT id::text, holder_id::text, attraction_id, slot_start, slot_end, status, "
        "payment_ref, amount_paise FROM passes WHERE id = %s AND holder_id = %s",
        (pass_id, holder_id),
    ).fetchone()
    return PassRow(*row) if row else None


def list_passes(conn: psycopg.Connection, holder_id: str) -> list[PassRow]:
    rows = conn.execute(
        "SELECT id::text, holder_id::text, attraction_id, slot_start, slot_end, status, "
        "payment_ref, amount_paise FROM passes WHERE holder_id = %s "
        "ORDER BY slot_start DESC LIMIT 50",
        (holder_id,),
    ).fetchall()
    return [PassRow(*r) for r in rows]


# ---------- Scans ----------


@dataclass(frozen=True)
class Admission:
    event_id: str
    attraction_id: str
    scanned_at: datetime


def admit(
    conn: psycopg.Connection,
    claims: Claims,
    *,
    gate_id: str,
    source: str,
    now: datetime | None = None,
) -> Admission:
    """Mark the pass used + write scan row + outbox row, all in ONE transaction.
    The outbox payload follows docs/contracts/gate-scan.v1.json."""
    if source not in SOURCES:
        raise ValueError(f"unknown source {source!r}")
    try:
        pass_id = str(uuid.UUID(claims.pid))
    except ValueError:
        raise Rejected("TOKEN_MALFORMED", 422, "Token is not readable") from None
    scanned_at = now or datetime.now(UTC)
    event_id = str(uuid.uuid4())
    slot_start = datetime.fromtimestamp(claims.ss, UTC)
    slot_end = datetime.fromtimestamp(claims.se, UTC)

    try:
        with conn.transaction():
            updated = conn.execute(
                "UPDATE passes SET status = 'used', used_at = %s "
                "WHERE id = %s AND status = 'booked' AND attraction_id = %s "
                "AND slot_start = %s AND slot_end = %s RETURNING id",
                (scanned_at, pass_id, claims.aid, slot_start, slot_end),
            ).fetchone()
            if updated is None:
                raise _why_not_admitted(conn, pass_id)
            conn.execute(
                "INSERT INTO scans "
                "(id, pass_id, attraction_id, gate_id, scanned_at, simulated, source) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s)",
                (
                    uuid.uuid4(),
                    pass_id,
                    claims.aid,
                    gate_id,
                    scanned_at,
                    source == "simulated",
                    source,
                ),
            )
            # Contract gate-scan.v1. No pass id or holder id: crowd data has no personal link.
            payload = {
                "schemaVersion": 1,
                "id": event_id,
                "attractionId": claims.aid,
                "occurredAt": scanned_at.isoformat().replace("+00:00", "Z"),
                "source": source,
                "gateId": gate_id,
            }
            rid = request_id.get()
            if rid:
                payload["requestId"] = rid
            conn.execute(
                "INSERT INTO outbox (id, aggregatetype, aggregateid, type, payload) "
                "VALUES (%s, %s, %s, %s, %s)",
                (event_id, TOPIC, claims.aid, EVENT_TYPE, Jsonb(payload)),
            )
    except errors.UniqueViolation:
        raise Rejected("ALREADY_USED", 409, "This pass has already been used") from None
    return Admission(event_id=event_id, attraction_id=claims.aid, scanned_at=scanned_at)


def _why_not_admitted(conn: psycopg.Connection, pass_id: str) -> Rejected:
    row = conn.execute("SELECT status FROM passes WHERE id = %s", (pass_id,)).fetchone()
    if row is None:
        return Rejected("PASS_NOT_FOUND", 404, "No such pass")
    if row[0] == "used":
        return Rejected("ALREADY_USED", 409, "This pass has already been used")
    if row[0] == "cancelled":
        return Rejected("PASS_CANCELLED", 409, "This pass was cancelled")
    # Booked, but venue/slot in the token don't match the row: only possible with a forged token.
    return Rejected("TOKEN_TAMPERED", 422, "Token does not match the pass")
