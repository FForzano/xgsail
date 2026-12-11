"""How good a maneuver was: speed kept through it and time to get it back,
each against the reference of its boat family."""

import json
import re
from pathlib import Path
from typing import Optional

from .gamification_rules import HULLS

REFERENCE = json.loads(
    Path(__file__).with_name("gamification_reference.json").read_text())


def _has_word(name: str, words: "list[str]") -> bool:
    return any(re.search(rf"\b{re.escape(w)}", name) for w in words)


def family_of(class_name: Optional[str], hull_type: Optional[str]) -> Optional[str]:
    """The reference family, or ``None`` when the craft cannot be judged."""
    name = (class_name or "").lower()
    if hull_type not in HULLS or _has_word(name, REFERENCE["excluded_class_words"]):
        return None
    if hull_type == "monohull":
        return "dinghy"
    return "sport_cat" if _has_word(name, REFERENCE["sport_cat_words"]) else "beach_cat"


def wind_band(tws_kts: Optional[float]) -> Optional[str]:
    if tws_kts is None:
        return None
    wind = REFERENCE["wind"]
    if tws_kts < wind["light_below_kts"]:
        return "light"
    return "strong" if tws_kts > wind["strong_above_kts"] else "medium"


def _curve(family: str, skill: str, measure: str,
           band: Optional[str]) -> "list[tuple[float, float]]":
    """(value, score) points, value ascending: less speed lost or time is better."""
    factor = (REFERENCE["wind"]["off_medium_factor"]
              if band in ("light", "strong") else 1.0)
    great, good, base, zero = (
        v * factor for v in REFERENCE["families"][family][skill][measure])
    return [(0.0, 100.0), (great, 90.0), (good, 70.0), (base, 50.0), (zero, 0.0)]


def _score_on(points: "list[tuple[float, float]]", value: float) -> float:
    if value <= 0:
        return 100.0
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if value <= x1:
            return y0 + (y1 - y0) * (value - x0) / (x1 - x0)
    return 0.0


def _value_for(points: "list[tuple[float, float]]", target: float) -> float:
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if target >= y1:
            return x0 + (x1 - x0) * (y0 - target) / (y0 - y1)
    return points[-1][0]


def score(kept: float, seconds: float, family: str, skill: str,
          band: Optional[str] = None) -> float:
    """``kept`` is the slowest speed over the entry speed, ``seconds`` the time
    from the start of the maneuver until the boat is back at speed. Half each."""
    return (_score_on(_curve(family, skill, "speed_lost", band), 1 - kept)
            + _score_on(_curve(family, skill, "seconds", band), seconds)) / 2


def limits_for_score(target: float, family: str, skill: str) -> "tuple[float, float]":
    """Speed kept and seconds that each earn ``target`` in medium wind."""
    return (1 - _value_for(_curve(family, skill, "speed_lost", None), target),
            _value_for(_curve(family, skill, "seconds", None), target))
