"""Distance rules for suggestions and walking routes.

Rule (D13): "quieter nearby" suggestions and walking routes only include attractions within
WALK_RADIUS_KM of the current one. An attraction with NO other attraction inside that radius
is a "day trip" item (today: Koyikkal Palace). Day-trip items never appear in suggestions or
routes; they are shown separately.

Distances are straight-line (haversine) between ILLUSTRATIVE coordinates, so they are
approximate. Real walking distance is longer.
"""

from __future__ import annotations

import math
from collections.abc import Iterable, Sequence

WALK_RADIUS_KM = 5.0
EARTH_RADIUS_KM = 6371.0088


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance in km."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * EARTH_RADIUS_KM * math.asin(math.sqrt(a))


def day_trip_ids(
    points: Sequence[tuple[str, float, float]], radius_km: float = WALK_RADIUS_KM
) -> set[str]:
    """IDs of points that have no other point within radius_km."""
    result: set[str] = set()
    for pid, lat, lng in points:
        if not any(
            other != pid and haversine_km(lat, lng, olat, olng) <= radius_km
            for other, olat, olng in points
        ):
            result.add(pid)
    return result


def within_radius(
    origin: tuple[float, float],
    candidates: Iterable[tuple[str, float, float]],
    radius_km: float = WALK_RADIUS_KM,
) -> list[tuple[str, float]]:
    """(id, distance_km) for candidates within radius_km of origin, nearest first."""
    olat, olng = origin
    hits = [(cid, haversine_km(olat, olng, lat, lng)) for cid, lat, lng in candidates]
    return sorted(((cid, d) for cid, d in hits if d <= radius_km), key=lambda x: x[1])
