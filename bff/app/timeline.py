"""Crowd levels at another time: "Earlier today" from stored scans, +1..3 h as a forecast.

Past (`earlier`): for each place, occupancy at each full hour today (IST, from 06:00) is the number
of scans in the 45-minute window before it (same rule as the live meter). We report the busiest
hour so far. Values are what Postgres stored, nothing estimated.

Forecast (`+1h`..`+3h`), at time t:
    expected = booked + usual
  - booked: our own timed passes still 'booked' whose slot overlaps (t - 45 min, t]: each is one
    visitor expected inside at t.
  - usual: the average number of scans in the same 45-minute window on up to 7 previous days that
    had any scans; if there are none yet, today's average per window so far.
  Level uses the plain thresholds (amber at 60 %, red at 85 %; no hysteresis: there is no previous
  level for a future time). The history is simulated, so every forecast says
  "Predicted from simulated history". All SQL is parameterised.
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta, timezone
from typing import Literal

import psycopg

IST = timezone(timedelta(hours=5, minutes=30))
WINDOW = timedelta(minutes=45)
DAY_START_HOUR = 6
HISTORY_DAYS = 7
EXCLUDE = "test-attraction"
FORECAST_LABEL = "Predicted from simulated history"

When = Literal["earlier", "+1h", "+2h", "+3h"]
WHENS: tuple[str, ...] = ("earlier", "+1h", "+2h", "+3h")


def level_for(ratio: float) -> str:
    return "red" if ratio >= 0.85 else "amber" if ratio >= 0.60 else "green"


@dataclass(frozen=True)
class PlaceAt:
    attraction_id: str
    level: str | None
    percent: float | None
    expected: int | None
    at: datetime | None
    booked: int = 0
    usual: float = 0.0


@dataclass(frozen=True)
class Timeline:
    when: str
    kind: Literal["past", "forecast"]
    at: datetime
    label: str
    why: str
    places: list[PlaceAt]


def _window_counts(conn: psycopg.Connection, start: datetime, end: datetime) -> dict[str, int]:
    rows = conn.execute(
        "SELECT attraction_id, count(*) FROM scans "
        "WHERE scanned_at > %s AND scanned_at <= %s AND attraction_id <> %s "
        "GROUP BY attraction_id",
        (start, end, EXCLUDE),
    ).fetchall()
    return {aid: int(n) for aid, n in rows}


def earlier_today(conn: psycopg.Connection, capacities: dict[str, int], now: datetime) -> Timeline:
    local = now.astimezone(IST)
    first = local.replace(hour=DAY_START_HOUR, minute=0, second=0, microsecond=0)
    hours = []
    t = first
    while t <= local:
        hours.append(t)
        t += timedelta(hours=1)
    best: dict[str, tuple[int, datetime]] = {}
    for h in hours:
        for aid, n in _window_counts(conn, h - WINDOW, h).items():
            if aid in capacities and n > best.get(aid, (0, h))[0]:
                best[aid] = (n, h)
    places = []
    for aid, cap in capacities.items():
        if aid in best:
            n, h = best[aid]
            places.append(PlaceAt(aid, level_for(n / cap), round(n / cap * 100, 1), n, h))
        else:
            places.append(PlaceAt(aid, None, None, None, None))
    busiest = max(best.items(), key=lambda kv: kv[1][0] / capacities[kv[0]], default=None)
    why = (
        f"Busiest hour so far for each place, from {len(hours)} hourly readings of stored scans "
        "since 6 AM."
        if best
        else "No scans stored today yet, so there is nothing to look back on."
    )
    if busiest:
        why += f" Peak overall at {busiest[1][1].strftime('%I %p').lstrip('0')}."
    return Timeline("earlier", "past", first, "Stored history (simulated)", why, places)


def forecast(
    conn: psycopg.Connection, capacities: dict[str, int], now: datetime, hours_ahead: int
) -> Timeline:
    t = now + timedelta(hours=hours_ahead)
    booked_rows = conn.execute(
        "SELECT attraction_id, count(*) FROM passes "
        "WHERE status = 'booked' AND slot_start <= %s AND slot_end > %s AND attraction_id <> %s "
        "GROUP BY attraction_id",
        (t, t - WINDOW, EXCLUDE),
    ).fetchall()
    booked = {aid: int(n) for aid, n in booked_rows}

    days = [
        d
        for d in range(1, HISTORY_DAYS + 1)
        if conn.execute(
            "SELECT 1 FROM scans WHERE scanned_at > %s AND scanned_at <= %s LIMIT 1",
            (now - timedelta(days=d, hours=12), now - timedelta(days=d) + timedelta(hours=12)),
        ).fetchone()
    ]
    usual: dict[str, float] = defaultdict(float)
    if days:
        for d in days:
            shift = timedelta(days=d)
            for aid, n in _window_counts(conn, t - shift - WINDOW, t - shift).items():
                usual[aid] += n / len(days)
        basis = f"the same time on {len(days)} earlier day{'s' if len(days) != 1 else ''}"
    else:
        local = now.astimezone(IST)
        first = local.replace(hour=DAY_START_HOUR, minute=0, second=0, microsecond=0)
        hours = max(1, int((local - first).total_seconds() // 3600))
        today = _window_counts(conn, first.astimezone(UTC), now)
        windows = hours * 60 / 45
        for aid, n in today.items():
            usual[aid] = n / windows
        basis = "today's average so far (no earlier days stored yet)"

    places = []
    for aid, cap in capacities.items():
        exp = booked.get(aid, 0) + usual.get(aid, 0.0)
        places.append(
            PlaceAt(
                aid,
                level_for(exp / cap),
                round(exp / cap * 100, 1),
                round(exp),
                t,
                booked.get(aid, 0),
                round(usual.get(aid, 0.0), 1),
            )
        )
    n_booked = sum(booked.values())
    why = (
        f"{n_booked} timed pass{'es' if n_booked != 1 else ''} booked for then, "
        f"plus the usual number of entries at {basis}."
    )
    return Timeline(f"+{hours_ahead}h", "forecast", t, FORECAST_LABEL, why, places)


def crowd_at(
    conn: psycopg.Connection, capacities: dict[str, int], when: str, now: datetime | None = None
) -> Timeline:
    now = now or datetime.now(UTC)
    if when == "earlier":
        return earlier_today(conn, capacities, now)
    if when in ("+1h", "+2h", "+3h"):
        return forecast(conn, capacities, now, int(when[1]))
    raise ValueError(f"unknown when {when!r}")
