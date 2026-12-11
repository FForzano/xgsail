"""Loads a sailor's history, replays it (``backend.gamification``) and keeps
what they unlocked.

Computed on read: nothing to backfill, nothing a reanalysis can double. The
only write is the high-water mark of what was unlocked.
"""

import uuid
from dataclasses import asdict
from datetime import date, datetime, timedelta, timezone
from typing import Optional

from .. import gamification as game
from ..repositories import get_repos
from ..schemas.gamification import (
    GamificationModel,
    GoalModel,
    GradeModel,
    MedalModel,
    OutingModel,
    OutingSkillModel,
    SkillModel,
    SkillNextModel,
    StreakModel,
    UnlockModel,
)
from . import regatta_outings
from .progress import to_local

PERCENTILE_WINDOW = timedelta(days=30)
PERCENTILE_MIN_USERS = 20
# A goal or record is only celebrated while the outing is still fresh.
RECENT_EVENT = timedelta(days=14)


def _maneuver(row: dict) -> game.Maneuver:
    seconds = None
    if row["duration_sec"] is not None and row["recovery_time_sec"] is not None:
        seconds = row["duration_sec"] + row["recovery_time_sec"]
    return game.Maneuver(row["maneuver_type"], row["start_time"], row["speed_before_kts"],
                         row["speed_min_kts"], seconds)


def _records(user_id: uuid.UUID, tz_offset_minutes: int) -> "list[game.SessionRecord]":
    repo = get_repos().gamification
    maneuvers: "dict[uuid.UUID, list]" = {}
    for m in repo.maneuvers(user_id):
        maneuvers.setdefault(m["session_id"], []).append(_maneuver(m))
    winds = repo.session_winds(user_id)
    crew = repo.crewmates(user_id)
    history = repo.history(user_id)
    raced = regatta_outings.matches({row["id"]: row["started_at"] for row in history},
                                    tz_offset_minutes=tz_offset_minutes)
    return [game.SessionRecord(
        session_id=row["id"],
        activity_id=row["activity_id"],
        boat_id=row["boat_id"],
        crewmates=frozenset(crew.get(row["id"], ())),
        started_at=to_local(row["started_at"], tz_offset_minutes),
        duration_s=row["duration_s"] or 0,
        distance_m=row["distance_m"] or 0.0,
        tws_kts=winds.get(row["id"]),
        class_name=row["class_name"],
        hull=row["hull_type"],
        is_race=row["activity_type"] == "race" or row["id"] in raced,
        maneuvers=tuple(maneuvers.get(row["id"], ())),
    ) for row in history]


def _events(outing: game.OutingResult, today: date) -> "list[tuple[str, int]]":
    """The goal and record of a recent outing, stored so they are celebrated once."""
    if today - outing.day > RECENT_EVENT:
        return []
    hits = (("goal", outing.goal_met), ("record", outing.xp_record))
    return [(f"{kind}:{outing.day.isoformat()}", 1) for kind, hit in hits if hit]


def _stale_level(achievement_id: str, outing: game.OutingResult, today: date) -> bool:
    """A maneuver level earned long ago is stored as already seen: after a
    recalibration it is a correction, not news."""
    maneuver_level = achievement_id.startswith(
        tuple(game.skill_id(skill) + ":" for skill in game.SKILLS))
    return maneuver_level and today - outing.day > RECENT_EVENT


class _State:
    """A replay merged with what was already unlocked, which wins when higher."""

    def __init__(self, user_id: uuid.UUID, tz_offset_minutes: int, now: datetime):
        repo = get_repos().gamification
        records = _records(user_id, tz_offset_minutes)
        self.replay = game.replay_history(records)
        self.activity_of = {r.session_id: r.activity_id for r in records}
        self.today: date = to_local(now, tz_offset_minutes).date()
        started = {r.session_id: r.started_at for r in records}
        have = {(a.achievement_id, a.tier) for a in repo.list_achievements(user_id)}
        offset = timedelta(minutes=tz_offset_minutes)
        repo.unlock(user_id, [
            {"achievement_id": achievement_id, "tier": tier,
             "session_id": outing.session_ids[0],
             "unlocked_at": (started[outing.session_ids[0]] - offset)
             .replace(tzinfo=timezone.utc),
             "seen_at": now if _stale_level(achievement_id, outing, self.today) else None}
            for outing in self.replay.outings
            for achievement_id, tier in outing.unlocked + _events(outing, self.today)
            if (achievement_id, tier) not in have
        ])
        self.achievements = repo.list_achievements(user_id)

    def tier(self, achievement_id: str) -> int:
        return max((a.tier for a in self.achievements if a.achievement_id == achievement_id),
                   default=0)


def _grade(xp: int, floor_index: int = 0) -> GradeModel:
    steps = game.grade_steps()
    index = max(game.grade_index(xp), floor_index)
    key, step, floor = steps[index]
    return GradeModel(
        key=key, step=step, index=index, xp=max(xp, floor), xp_floor=floor,
        xp_next=steps[index + 1][2] if index + 1 < len(steps) else None)


def _goal(goal: Optional[game.Goal]) -> Optional[GoalModel]:
    return GoalModel(**asdict(goal)) if goal is not None else None


def _quality_skill(state: _State, skill: str, hull: Optional[str]) -> SkillModel:
    tracked = state.replay.skills.get((skill, hull), game.SkillState())
    level = max(tracked.level, state.tier(game.skill_id(skill, hull)) if hull else 0)
    upcoming = None
    if level < max(game.SKILL_LEVELS):
        req = game.requirement(tracked.history, level + 1)
        upcoming = SkillNextModel(**{**req, "score": None if req["score"] is None
                                     else round(req["score"])})
    last = tracked.history[-1] if tracked.history else None
    return SkillModel(
        key=skill, hull=hull, level=level,
        form=None if tracked.form is None else round(tracked.form),
        kept_pct=None if last is None else round(100 * last.kept),
        seconds=None if last is None else round(last.seconds),
        resting=tracked.last_day is not None
        and state.today - tracked.last_day > game.RESTING_AFTER,
        next=upcoming)


def _consistency(state: _State) -> SkillModel:
    weeks = int(state.replay.counters["weeks"])
    level = max(game.consistency_level(weeks), state.tier(game.skill_id(game.CONSISTENCY)))
    upcoming = None
    if level < len(game.CONSISTENCY_WEEKS):
        upcoming = SkillNextModel(level=level + 1, outings=weeks,
                                  outings_needed=game.CONSISTENCY_WEEKS[level])
    return SkillModel(key=game.CONSISTENCY, level=level, next=upcoming)


def _skills(state: _State) -> "list[SkillModel]":
    # One track per hull type sailed: a catamaran's tacks say nothing about a dinghy's.
    hulls = [h for h in game.HULLS if any((s, h) in state.replay.skills for s in game.SKILLS)]
    hulls = hulls or [state.replay.last_hull]
    out = [_quality_skill(state, s, h) for h in hulls for s in game.SKILLS]
    return out + [_consistency(state)]


def _medals(state: _State) -> "list[MedalModel]":
    unlocked = {a.achievement_id: a for a in state.achievements}
    medals = []
    for medal, (counter, target) in game.MEDALS.items():
        row = unlocked.get(medal)
        current = target if row else min(target, int(state.replay.counters[counter]))
        medals.append(MedalModel(
            id=medal, target=target, current=current,
            unlocked_at=row.unlocked_at if row else None,
            session_id=row.session_id if row else None,
            activity_id=state.activity_of.get(row.session_id) if row else None))
    return medals


def _more_active_than(user_id: uuid.UUID, now: datetime) -> Optional[int]:
    """Share of the sailors active this month that ``user_id`` outsailed, only
    with a crowd large enough to stay anonymous."""
    days = get_repos().gamification.outing_days_by_user(now - PERCENTILE_WINDOW)
    mine = days.get(user_id, 0)
    if not mine or len(days) < PERCENTILE_MIN_USERS:
        return None
    below = sum(1 for other, n in days.items() if other != user_id and n < mine)
    return 10 * (10 * below // (len(days) - 1))


def summary(user_id: uuid.UUID, *, tz_offset_minutes: int = 0,
            now: Optional[datetime] = None) -> GamificationModel:
    now = now or datetime.now(timezone.utc)
    state = _State(user_id, tz_offset_minutes, now)
    replay = state.replay
    weeks, pauses, out = game.current_streak(replay, state.today)
    return GamificationModel(
        grade=_grade(replay.xp, state.tier(game.GRADE_ID)),
        streak=StreakModel(weeks=weeks, pauses_left=pauses, out_this_week=out,
                           next_bonus=game.streak_bonus(weeks)),
        outings=int(replay.counters["outings"]),
        more_active_than_pct=_more_active_than(user_id, now),
        scorable=replay.last_hull is not None,
        goal=_goal(game.next_goal(replay)),
        skills=_skills(state),
        medals=_medals(state),
        unseen=[UnlockModel(id=a.achievement_id, tier=a.tier)
                for a in state.achievements if a.seen_at is None])


def outing(user_id: uuid.UUID, session_id: uuid.UUID, *, tz_offset_minutes: int = 0,
           now: Optional[datetime] = None) -> Optional[OutingModel]:
    """The debrief of the day ``session_id`` belongs to, or ``None`` when the
    caller was not aboard."""
    state = _State(user_id, tz_offset_minutes, now or datetime.now(timezone.utc))
    found = next((o for o in state.replay.outings if session_id in o.session_ids), None)
    if found is None:
        return None
    return OutingModel(
        day=found.day, sessions=len(found.session_ids), counted=found.counted,
        goal=_goal(found.goal), goal_met=found.goal_met,
        xp_presence=found.xp_presence, xp_goal=found.xp_goal,
        xp_record=found.xp_record, xp_streak=found.xp_streak,
        streak_weeks=found.streak_weeks, xp=found.xp,
        grade=_grade(found.xp_total),
        skills=[OutingSkillModel(key=r.skill, **{k: v for k, v in asdict(r).items()
                                                  if k != "skill"})
                for r in found.skills],
        unlocked=[UnlockModel(id=i, tier=t) for i, t in found.unlocked],
        next_goal=_goal(game.next_goal(state.replay)))


def mark_seen(user_id: uuid.UUID, *, now: Optional[datetime] = None) -> None:
    get_repos().gamification.mark_seen(user_id, now or datetime.now(timezone.utc))
