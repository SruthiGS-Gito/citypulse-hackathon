"""Crowd level with hysteresis, plus a simple confidence label. Pure functions, no I/O.

Thresholds (SPEC §8): a place must cross a HIGHER line to go up than to come back down,
so the colour doesn't flicker when the ratio hovers near a line.

    green -> amber  ratio >= 0.60        amber -> green  ratio < 0.50
    amber -> red    ratio >= 0.85        red   -> amber  ratio < 0.75
    green -> red    ratio >= 0.85 (jump)
    red   -> green  ratio < 0.50 (jump; our addition: below amber's own "down" line)
"""

from __future__ import annotations

from typing import Literal

Level = Literal["green", "amber", "red"]

UP_AMBER = 0.60
DOWN_GREEN = 0.50
UP_RED = 0.85
DOWN_AMBER = 0.75


def next_level(prev: Level | None, ratio: float) -> Level:
    if prev is None or prev == "green":
        if ratio >= UP_RED:
            return "red"
        if ratio >= UP_AMBER:
            return "amber"
        return "green"
    if prev == "amber":
        if ratio >= UP_RED:
            return "red"
        if ratio < DOWN_GREEN:
            return "green"
        return "amber"
    # prev == "red"
    if ratio < DOWN_GREEN:
        return "green"
    if ratio < DOWN_AMBER:
        return "amber"
    return "red"


def confidence(occupancy: int, last_event_age_ms: int) -> Literal["high", "medium", "low"]:
    """Heuristic, documented as such: fresher scans = more trust in the estimate.
    We have no exit scans (occupancy = entries in the last 45 min), so this is never 'certain'.
    """
    if occupancy == 0:
        return "low"
    if last_event_age_ms <= 5 * 60_000:
        return "high"
    if last_event_age_ms <= 15 * 60_000:
        return "medium"
    return "low"
