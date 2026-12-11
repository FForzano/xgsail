"""The game: thresholds, medals and the pure replay that turns a sailing
history into XP, levels, streaks and goals (docs/gamification.md).

Everything here is a pure function of the history, so a reprocessed session can
never count twice. Only what was unlocked is persisted, by the caller. Texts
live in the frontend; this module speaks in ids.
"""

import uuid
from collections import Counter
from dataclasses import dataclass, field
from datetime import date, datetime
from statistics import median
from typing import Optional

from .gamification_rules import (
    CLEAN_SCORE,
    COMEBACK_OUTINGS,
    CONSISTENCY,
    CONSISTENCY_WEEKS,
    FORM_OUTINGS,
    GRADES,
    GRADE_ID,
    HULLS,
    MAX_PER_OUTING,
    MEDALS,
    MILE_M,
    MIN_GAP_S,
    MIN_SPEED_BEFORE_KTS,
    OUTING_MIN_S,
    RESTING_AFTER,
    SERIES_LEN,
    SKILLS,
    SKILL_LEVELS,
    STREAK_PAUSE_WEEKS,
    XP_CAP,
    XP_GOAL,
    XP_PRESENCE,
    XP_RECORD,
    XP_STREAK,
    XP_STREAK_MAX,
    LAST_GRADE_STEP_XP,
)
from .gamification_scoring import family_of, limits_for_score, score, wind_band


def skill_id(skill: str, hull: Optional[str] = None) -> str:
    return f"skill:{skill}:{hull}" if hull else f"skill:{skill}"


# --- history ------------------------------------------------------------------

@dataclass(frozen=True)
class Maneuver:
    kind: str
    time: float
    speed_before_kts: Optional[float]
    speed_min_kts: Optional[float]
    # From the start of the maneuver until the boat is back at speed.
    seconds: Optional[float]


@dataclass(frozen=True)
class SessionRecord:
    session_id: uuid.UUID
    started_at: datetime  # the sailor's local wall clock
    duration_s: int = 0
    distance_m: float = 0.0
    tws_kts: Optional[float] = None
    class_name: Optional[str] = None
    hull: Optional[str] = None
    is_race: bool = False
    maneuvers: "tuple[Maneuver, ...]" = ()
    activity_id: Optional[object] = None
    boat_id: Optional[object] = None
    crewmates: "frozenset" = frozenset()


@dataclass(frozen=True)
class Goal:
    kind: str  # "count": that many maneuvers; "score": a median at least this good
    skill: str
    hull: str
    target: int
    target_kept_pct: Optional[int] = None
    target_seconds: Optional[int] = None


@dataclass(frozen=True)
class SkillEntry:
    day: date
    score: float
    kept: float
    seconds: float
    band: Optional[str]


@dataclass
class SkillState:
    level: int = 0
    history: "list[SkillEntry]" = field(default_factory=list)
    best: Optional[float] = None
    comeback_left: int = 0
    last_day: Optional[date] = None
    family: Optional[str] = None

    @property
    def form(self) -> Optional[float]:
        recent = self.history[-FORM_OUTINGS:]
        return median(e.score for e in recent) if recent else None


@dataclass
class SkillResult:
    skill: str
    hull: str
    maneuvers: int
    kept_pct: int
    seconds: int
    score: float
    previous_score: Optional[int]
    level: int
    level_up: bool


@dataclass
class OutingResult:
    day: date
    session_ids: "list[uuid.UUID]"
    counted: bool
    goal: Optional[Goal] = None
    goal_met: bool = False
    xp_presence: int = 0
    xp_goal: int = 0
    xp_record: int = 0
    xp_streak: int = 0
    streak_weeks: int = 0
    skills: "list[SkillResult]" = field(default_factory=list)
    unlocked: "list[tuple[str, int]]" = field(default_factory=list)
    xp_total: int = 0

    @property
    def xp(self) -> int:
        return min(XP_CAP, self.xp_presence + self.xp_goal + self.xp_record) + self.xp_streak


@dataclass
class Replay:
    xp: int = 0
    skills: "dict[tuple[str, str], SkillState]" = field(default_factory=dict)
    counters: "dict[str, float]" = field(default_factory=lambda: dict.fromkeys(
        ("outings", "tacks", "gybes", "miles", "clean_series", "records", "regattas",
         "best_streak", "weeks", "goals", "longest_hours", "longest_miles",
         "strong_outings", "wind_bands", "boats", "crewmates", "years", "hulls"), 0))
    # Distinct things met in counting outings, by counter name.
    seen: "dict[str, set]" = field(default_factory=lambda: {
        key: set() for key in ("wind_bands", "boats", "crewmates", "years", "hulls")})
    streak: int = 0
    last_week: Optional[int] = None
    last_hull: Optional[str] = None
    best_distance_m: float = 0.0
    last_day: Optional[date] = None
    outings: "list[OutingResult]" = field(default_factory=list)
    reached: "set[tuple[str, int]]" = field(default_factory=set)


# --- levels, grades, streak ----------------------------------------------------

def requirement(history: "list[SkillEntry]", level: int) -> dict:
    """How far ``history`` is from ``level``, over the latest outings it asks for."""
    min_score, outings, bands, years = SKILL_LEVELS[level]
    window = history[-outings:]
    return {
        "level": level,
        "min_score": min_score,
        "score": median(e.score for e in window) if window else None,
        "outings": len(window), "outings_needed": outings,
        "wind_bands": len({e.band for e in window if e.band}), "wind_bands_needed": bands,
        "years": len({e.day.year for e in window}), "years_needed": years,
    }


def _meets(req: dict) -> bool:
    return (req["outings"] >= req["outings_needed"]
            and (req["min_score"] is None or req["score"] >= req["min_score"])
            and req["wind_bands"] >= req["wind_bands_needed"]
            and req["years"] >= req["years_needed"])


def consistency_level(weeks: int) -> int:
    return sum(1 for threshold in CONSISTENCY_WEEKS if weeks >= threshold)


def grade_steps() -> "list[tuple[str, int, int]]":
    """Every (grade, step 1-3, XP floor), lowest first."""
    steps = []
    for i, (key, floor) in enumerate(GRADES):
        span = (GRADES[i + 1][1] - floor) / 3 if i + 1 < len(GRADES) else LAST_GRADE_STEP_XP
        steps += [(key, n + 1, round(floor + span * n)) for n in range(3)]
    return steps


def grade_index(xp: int) -> int:
    return max(i for i, (_, _, floor) in enumerate(grade_steps()) if xp >= floor)


def week_index(day: date) -> int:
    return (day.toordinal() - day.weekday()) // 7


def current_streak(replay: Replay, today: date) -> "tuple[int, int, bool]":
    """(weeks, pauses left, already out this week)."""
    if replay.last_week is None:
        return 0, STREAK_PAUSE_WEEKS, False
    week = week_index(today)
    empty = max(0, week - replay.last_week - 1)
    if empty > STREAK_PAUSE_WEEKS:
        return 0, STREAK_PAUSE_WEEKS, False
    return replay.streak, STREAK_PAUSE_WEEKS - empty, week == replay.last_week


def streak_bonus(weeks_before: int) -> int:
    """XP for extending a streak that already counts ``weeks_before`` weeks."""
    return min(XP_STREAK_MAX, XP_STREAK * weeks_before)


# --- goals ---------------------------------------------------------------------

def next_goal(replay: Replay, hull: Optional[str] = None) -> Optional[Goal]:
    """One goal, on the weakest skill. ``None`` until a classed boat is sailed."""
    hull = hull or replay.last_hull
    if hull is None:
        return None
    states = {s: replay.skills.get((s, hull), SkillState()) for s in SKILLS}
    skill = min(SKILLS, key=lambda s: (states[s].level, states[s].form or 0))
    state = states[skill]
    if state.level == 0 or state.form is None:
        return Goal("count", skill, hull, SERIES_LEN)
    if state.level < max(SKILL_LEVELS):
        wanted = SKILL_LEVELS[state.level + 1][0]
        form = round(state.form)
        # Never below current form: a level can lag the score for lack of wind variety.
        target = max(form, min(wanted, max(SKILL_LEVELS[2][0], form + 5)))
    else:
        target = SKILL_LEVELS[state.level][0]
    kept, seconds = limits_for_score(target, state.family, skill)
    return Goal("score", skill, hull, target, round(100 * kept), round(seconds))


# --- replay --------------------------------------------------------------------

def valid_maneuvers(session: SessionRecord) -> "list[Maneuver]":
    """Real maneuvers only: some way on, and spaced apart."""
    valid, last = [], None
    for m in sorted(session.maneuvers, key=lambda m: m.time):
        if m.kind not in SKILLS or (m.speed_before_kts or 0) < MIN_SPEED_BEFORE_KTS:
            continue
        if last is not None and m.time - last < MIN_GAP_S:
            continue
        valid.append(m)
        last = m.time
    return valid


@dataclass
class _Pool:
    """One skill's measured maneuvers over a whole outing."""

    kept: "list[float]" = field(default_factory=list)
    seconds: "list[float]" = field(default_factory=list)
    scores: "list[float]" = field(default_factory=list)
    bands: "list[str]" = field(default_factory=list)
    family: Optional[str] = None


def _pool(sessions: "list[SessionRecord]") -> "tuple[dict, Counter, bool]":
    """Maneuvers of a day by (skill, hull), plus how many of each kind were made
    and whether a clean series happened."""
    pools: "dict[tuple[str, str], _Pool]" = {}
    made, series, clean = Counter(), 0, False
    for session in sessions:
        family = family_of(session.class_name, session.hull)
        band = wind_band(session.tws_kts)
        for m in valid_maneuvers(session)[:MAX_PER_OUTING]:
            made[m.kind] += 1
            if family is None or m.speed_min_kts is None or m.seconds is None:
                continue
            kept = m.speed_min_kts / m.speed_before_kts
            points = score(kept, m.seconds, family, m.kind, band)
            if m.kind == "tack":
                series = series + 1 if points >= CLEAN_SCORE else 0
                clean = clean or series >= SERIES_LEN
            pool = pools.setdefault((m.kind, session.hull), _Pool())
            pool.kept.append(kept)
            pool.seconds.append(m.seconds)
            pool.scores.append(points)
            pool.family = family
            if band:
                pool.bands.append(band)
    return pools, made, clean


def _advance_skill(state: SkillState, pool: _Pool, skill: str, hull: str,
                   day: date) -> "tuple[SkillResult, bool]":
    """Fold one counting outing into a skill; returns its result and whether it
    beat the personal record."""
    # Against every outing, counted or not, or a comeback would never end.
    if state.last_day and day - state.last_day > RESTING_AFTER:
        state.comeback_left = COMEBACK_OUTINGS
    state.last_day = day
    entry = SkillEntry(day, median(pool.scores), median(pool.kept), median(pool.seconds),
                       max(set(pool.bands), key=pool.bands.count) if pool.bands else None)
    previous = state.history[-1].score if state.history else None
    state.family = pool.family
    record = state.best is not None and entry.score > state.best
    state.best = entry.score if state.best is None else max(state.best, entry.score)
    before = state.level
    if state.comeback_left:
        state.comeback_left -= 1
    else:
        state.history.append(entry)
        state.level = max([state.level] + [
            level for level in SKILL_LEVELS if level > state.level
            and _meets(requirement(state.history, level))])
    result = SkillResult(skill, hull, len(pool.scores), round(100 * entry.kept),
                         round(entry.seconds), round(entry.score),
                         round(previous) if previous is not None else None,
                         state.level, state.level > before)
    return result, record


def _goal_met(goal: Goal, results: "list[SkillResult]") -> bool:
    for r in results:
        if (r.skill, r.hull) == (goal.skill, goal.hull):
            return r.maneuvers >= goal.target if goal.kind == "count" else r.score >= goal.target
    return False


def _reach(replay: Replay, outing: OutingResult, achievement_id: str, tier: int) -> None:
    if (achievement_id, tier) not in replay.reached:
        replay.reached.add((achievement_id, tier))
        outing.unlocked.append((achievement_id, tier))


def _play_skills(replay: Replay, outing: OutingResult, pools: dict) -> bool:
    """Advance every skill with enough maneuvers; True if one beat its best."""
    beaten = False
    for (skill, hull), pool in sorted(pools.items()):
        if len(pool.scores) < SERIES_LEN:
            continue
        state = replay.skills.setdefault((skill, hull), SkillState())
        result, record = _advance_skill(state, pool, skill, hull, outing.day)
        beaten = beaten or record
        outing.skills.append(result)
        for level in range(1, result.level + 1):
            _reach(replay, outing, skill_id(skill, hull), level)
    return beaten


def _count_outing(replay: Replay, outing: OutingResult, is_race: bool,
                  record: bool) -> None:
    counters = replay.counters
    week = week_index(outing.day)
    if replay.last_week != week:
        alive = (replay.last_week is not None
                 and week - replay.last_week - 1 <= STREAK_PAUSE_WEEKS)
        replay.streak = replay.streak + 1 if alive else 1
        replay.last_week = week
        counters["weeks"] += 1
        outing.xp_streak = streak_bonus(replay.streak - 1)
        outing.streak_weeks = replay.streak
    counters["outings"] += 1
    counters["best_streak"] = max(counters["best_streak"], replay.streak)
    counters["regattas"] += is_race
    counters["records"] += record


def _count_experience(replay: Replay, day: date,
                      sessions: "list[SessionRecord]") -> None:
    """What a counting outing adds beyond volume: conditions, boats, people."""
    bands = {wind_band(s.tws_kts) for s in sessions} - {None}
    met = {
        "wind_bands": bands,
        "boats": {s.boat_id for s in sessions} - {None},
        "crewmates": {mate for s in sessions for mate in s.crewmates},
        "years": {day.year},
        "hulls": {s.hull for s in sessions} & set(HULLS),
    }
    counters = replay.counters
    for key, values in met.items():
        replay.seen[key] |= values
        counters[key] = len(replay.seen[key])
    counters["strong_outings"] += "strong" in bands
    for key, value in (("longest_hours", sum(s.duration_s for s in sessions) / 3600),
                       ("longest_miles", sum(s.distance_m for s in sessions) / MILE_M)):
        counters[key] = max(counters[key], value)


def _reward(replay: Replay, outing: OutingResult, record: bool) -> None:
    outing.goal_met = outing.goal is not None and _goal_met(outing.goal, outing.skills)
    outing.xp_presence = XP_PRESENCE
    outing.xp_goal = XP_GOAL if outing.goal_met else 0
    outing.xp_record = XP_RECORD if record else 0
    replay.counters["goals"] += outing.goal_met
    replay.xp += outing.xp


def _reach_milestones(replay: Replay, outing: OutingResult) -> None:
    counters = replay.counters
    for medal, (counter, target) in MEDALS.items():
        if counters[counter] >= target:
            _reach(replay, outing, medal, 1)
    for level in range(1, consistency_level(counters["weeks"]) + 1):
        _reach(replay, outing, skill_id(CONSISTENCY), level)
    for step in range(1, grade_index(replay.xp) + 1):
        _reach(replay, outing, GRADE_ID, step)


def _play_outing(replay: Replay, day: date, sessions: "list[SessionRecord]") -> None:
    distance = sum(s.distance_m for s in sessions)
    counted = sum(s.duration_s for s in sessions) >= OUTING_MIN_S
    pools, made, clean = _pool(sessions)
    hull = next((s.hull for s in sessions if family_of(s.class_name, s.hull)), None)
    outing = OutingResult(day, [s.session_id for s in sessions], counted)
    outing.goal = next_goal(replay, hull) if hull else None

    # Read before the skills advance: the distance record needs earlier outings.
    record = counted and replay.counters["outings"] >= 3 and distance > replay.best_distance_m
    record = _play_skills(replay, outing, pools) or record

    replay.counters["tacks"] += made["tack"]
    replay.counters["gybes"] += made["gybe"]
    replay.counters["miles"] += distance / MILE_M
    replay.counters["clean_series"] += clean
    replay.last_day = day
    replay.last_hull = hull or replay.last_hull
    if counted:
        _count_outing(replay, outing, any(s.is_race for s in sessions), record)
        _count_experience(replay, day, sessions)
        replay.best_distance_m = max(replay.best_distance_m, distance)
        _reward(replay, outing, record)

    _reach_milestones(replay, outing)
    outing.xp_total = replay.xp
    replay.outings.append(outing)


def replay_history(sessions: "list[SessionRecord]") -> Replay:
    """Play a sailor's whole history. An outing is a calendar day, so a race day
    split in several sessions is rewarded once."""
    days: "dict[date, list[SessionRecord]]" = {}
    for session in sorted(sessions, key=lambda s: s.started_at):
        days.setdefault(session.started_at.date(), []).append(session)
    replay = Replay()
    for day, group in days.items():
        _play_outing(replay, day, group)
    return replay
