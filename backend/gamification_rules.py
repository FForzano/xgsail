"""The numbers of the game: thresholds, XP and the medal catalogue."""

from datetime import timedelta

SKILLS = ("tack", "gybe")
CONSISTENCY = "consistency"
HULLS = ("monohull", "multihull")

OUTING_MIN_S = 20 * 60
MIN_SPEED_BEFORE_KTS = 2.0
MIN_GAP_S = 20
MAX_PER_OUTING = 30
SERIES_LEN = 5
CLEAN_SCORE = 50
FORM_OUTINGS = 5
RESTING_AFTER = timedelta(days=90)
COMEBACK_OUTINGS = 2
STREAK_PAUSE_WEEKS = 2
MILE_M = 1852.0

XP_PRESENCE, XP_GOAL, XP_RECORD, XP_CAP = 20, 30, 20, 70
# Paid on a week's first outing, on top of XP_CAP: per week of streak after the first.
XP_STREAK, XP_STREAK_MAX = 5, 20
GRADES = (("mozzo", 0), ("marinaio", 150), ("gabbiere", 800),
          ("nostromo", 2500), ("capitano", 6000), ("ammiraglio", 12000))
LAST_GRADE_STEP_XP = 4000

# level: (minimum median score, outings, wind bands, calendar years)
SKILL_LEVELS = {
    1: (None, 3, 0, 1),
    2: (30, 3, 0, 1),
    3: (45, 5, 0, 1),
    4: (60, 8, 0, 1),
    5: (70, 10, 2, 1),
    6: (75, 12, 3, 1),
    7: (85, 20, 3, 2),
    8: (90, 30, 3, 2),
}
CONSISTENCY_WEEKS = (2, 4, 8, 15, 25, 40, 60, 90)

# id: (counter, target)
MEDALS = {
    "first_outing": ("outings", 1),
    "outings_10": ("outings", 10),
    "outings_50": ("outings", 50),
    "clean_series": ("clean_series", 1),
    "tacks_50": ("tacks", 50),
    "tacks_500": ("tacks", 500),
    "miles_100": ("miles", 100),
    "miles_500": ("miles", 500),
    "streak_4": ("best_streak", 4),
    "streak_12": ("best_streak", 12),
    "first_record": ("records", 1),
    "first_regatta": ("regattas", 1),
    "outings_100": ("outings", 100),
    "outings_250": ("outings", 250),
    "streak_8": ("best_streak", 8),
    "seasons_3": ("years", 3),
    "gybes_50": ("gybes", 50),
    "gybes_500": ("gybes", 500),
    "tacks_2000": ("tacks", 2000),
    "clean_series_10": ("clean_series", 10),
    "goals_10": ("goals", 10),
    "goals_50": ("goals", 50),
    "records_10": ("records", 10),
    "miles_1000": ("miles", 1000),
    "long_day": ("longest_hours", 4),
    "big_day": ("longest_miles", 20),
    "strong_wind": ("strong_outings", 1),
    "all_winds": ("wind_bands", 3),
    "regattas_10": ("regattas", 10),
    "boats_3": ("boats", 3),
    "boats_10": ("boats", 10),
    "crew_5": ("crewmates", 5),
    "both_hulls": ("hulls", 2),
}
GRADE_ID = "grade"
