"""``/api/users/me/gamification`` — private to the sailor it describes."""

import uuid
from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel


class GradeModel(BaseModel):
    key: str
    step: int
    index: int
    xp: int
    xp_floor: int
    xp_next: Optional[int] = None


class StreakModel(BaseModel):
    weeks: int
    pauses_left: int
    out_this_week: bool
    next_bonus: int


class SkillNextModel(BaseModel):
    level: int
    min_score: Optional[int] = None
    score: Optional[int] = None
    outings: int
    outings_needed: int
    wind_bands: int = 0
    wind_bands_needed: int = 0
    years: int = 0
    years_needed: int = 0


class SkillModel(BaseModel):
    key: str
    hull: Optional[str] = None
    level: int
    max_level: int = 8
    form: Optional[int] = None
    kept_pct: Optional[int] = None
    seconds: Optional[int] = None
    resting: bool = False
    next: Optional[SkillNextModel] = None


class MedalModel(BaseModel):
    id: str
    unlocked_at: Optional[datetime] = None
    session_id: Optional[uuid.UUID] = None
    activity_id: Optional[uuid.UUID] = None
    current: int
    target: int


class GoalModel(BaseModel):
    kind: str
    skill: str
    hull: str
    target: int
    target_kept_pct: Optional[int] = None
    target_seconds: Optional[int] = None


class UnlockModel(BaseModel):
    id: str
    tier: int


class GamificationModel(BaseModel):
    grade: GradeModel
    streak: StreakModel
    outings: int
    more_active_than_pct: Optional[int] = None
    scorable: bool
    goal: Optional[GoalModel] = None
    skills: "list[SkillModel]"
    medals: "list[MedalModel]"
    unseen: "list[UnlockModel]"


class OutingSkillModel(BaseModel):
    key: str
    hull: str
    maneuvers: int
    kept_pct: int
    seconds: int
    score: int
    previous_score: Optional[int] = None
    level: int
    level_up: bool


class OutingModel(BaseModel):
    day: date
    sessions: int
    counted: bool
    goal: Optional[GoalModel] = None
    goal_met: bool
    xp_presence: int
    xp_goal: int
    xp_record: int
    xp_streak: int
    streak_weeks: int
    xp: int
    grade: GradeModel
    skills: "list[OutingSkillModel]"
    unlocked: "list[UnlockModel]"
    next_goal: Optional[GoalModel] = None
