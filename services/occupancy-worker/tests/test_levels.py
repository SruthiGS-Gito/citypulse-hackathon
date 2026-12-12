"""Hysteresis (SPEC §8): up at a higher line than down, so the colour doesn't flicker."""

import pytest

from worker.levels import confidence, next_level


@pytest.mark.parametrize(
    ("prev", "ratio", "expected"),
    [
        (None, 0.0, "green"),
        (None, 0.70, "amber"),
        (None, 0.90, "red"),
        ("green", 0.59, "green"),
        ("green", 0.60, "amber"),
        ("green", 0.85, "red"),  # jump
        ("amber", 0.55, "amber"),  # between 0.50 and 0.60: stays amber (hysteresis)
        ("amber", 0.49, "green"),
        ("amber", 0.84, "amber"),
        ("amber", 0.85, "red"),
        ("red", 0.80, "red"),  # between 0.75 and 0.85: stays red (hysteresis)
        ("red", 0.74, "amber"),
        ("red", 0.40, "green"),
    ],
)
def test_transitions(prev, ratio, expected):
    assert next_level(prev, ratio) == expected


def test_hovering_near_a_line_does_not_flicker():
    """Ratio oscillating around 0.60 changes level once, not on every sample."""
    level = "green"
    seen = [level]
    for ratio in [0.58, 0.61, 0.57, 0.62, 0.55, 0.59, 0.52]:
        level = next_level(level, ratio)
        seen.append(level)
    changes = sum(1 for a, b in zip(seen, seen[1:], strict=False) if a != b)
    assert changes == 1
    assert seen[-1] == "amber"


def test_confidence_falls_with_age():
    assert confidence(10, 60_000) == "high"
    assert confidence(10, 10 * 60_000) == "medium"
    assert confidence(10, 30 * 60_000) == "low"
    assert confidence(0, 0) == "low"
