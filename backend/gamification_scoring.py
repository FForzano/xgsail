"""How good a maneuver was: metres lost, against the reference of its boat family."""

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


def _curve(family: str, skill: str, loa_m: Optional[float],
           band: Optional[str]) -> "list[tuple[float, float]]":
    """(metres lost, score) points, loss ascending."""
    ref = REFERENCE["families"][family]
    unit = loa_m or ref["loa_m"]
    if band in ("light", "strong"):
        unit *= REFERENCE["wind"]["off_medium_factor"]
    great, good, base = (v * unit for v in ref[skill])
    return [(0.0, 100.0), (great, 90.0), (good, 70.0), (base, 50.0), (2 * base, 0.0)]


def score(lost_m: float, family: str, skill: str, loa_m: Optional[float] = None,
          band: Optional[str] = None) -> float:
    points = _curve(family, skill, loa_m, band)
    if lost_m <= 0:
        return 100.0
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if lost_m <= x1:
            return y0 + (y1 - y0) * (lost_m - x0) / (x1 - x0)
    return 0.0


def loss_for_score(target: float, family: str, skill: str,
                   loa_m: Optional[float] = None) -> float:
    """Inverse of :func:`score` in medium wind: the metres a goal allows."""
    points = _curve(family, skill, loa_m, None)
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if target >= y1:
            return x0 + (x1 - x0) * (y0 - target) / (y0 - y1)
    return points[-1][0]
