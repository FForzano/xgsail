"""Reads feeding ``services/gamification.py`` and the unlocked achievements."""

import uuid
from datetime import datetime

from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError

from ...db.models import (
    ActivityORM,
    BoatClassORM,
    BoatORM,
    PolarPointORM,
    SessionCrewORM,
    SessionManeuverORM,
    SessionORM,
    SessionStatsORM,
    UserAchievementORM,
)


class SqlGamificationRepo:
    def __init__(self, session_factory):
        self.Session = session_factory

    def history(self, user_id: uuid.UUID) -> "list[dict]":
        """Every session ``user_id`` crewed (never mere boat membership), with
        what is needed to judge it."""
        with self.Session() as s:
            q = (
                select(SessionORM.id, SessionORM.activity_id, SessionORM.boat_id,
                       SessionORM.started_at,
                       SessionStatsORM.distance_m, SessionStatsORM.duration_s,
                       BoatClassORM.name.label("class_name"), BoatClassORM.hull_type,
                       ActivityORM.type.label("activity_type"))
                .join(SessionCrewORM, SessionCrewORM.session_id == SessionORM.id)
                .join(BoatORM, BoatORM.id == SessionORM.boat_id)
                .outerjoin(BoatClassORM, BoatClassORM.id == BoatORM.boat_class_id)
                .outerjoin(SessionStatsORM, SessionStatsORM.session_id == SessionORM.id)
                .outerjoin(ActivityORM, ActivityORM.id == SessionORM.activity_id)
                .where(SessionCrewORM.user_id == user_id,
                       SessionORM.started_at.is_not(None))
                .order_by(SessionORM.started_at)
            )
            return [dict(row._mapping) for row in s.execute(q)]

    def crewmates(self, user_id: uuid.UUID) -> "dict[uuid.UUID, set[uuid.UUID]]":
        """Who else was aboard each of ``user_id``'s sessions."""
        mine = select(SessionCrewORM.session_id).where(SessionCrewORM.user_id == user_id)
        with self.Session() as s:
            q = select(SessionCrewORM.session_id, SessionCrewORM.user_id).where(
                SessionCrewORM.session_id.in_(mine), SessionCrewORM.user_id != user_id)
            found: "dict[uuid.UUID, set[uuid.UUID]]" = {}
            for session_id, mate in s.execute(q):
                found.setdefault(session_id, set()).add(mate)
            return found

    def maneuvers(self, user_id: uuid.UUID) -> "list[dict]":
        with self.Session() as s:
            q = (
                select(SessionManeuverORM.session_id,
                       SessionManeuverORM.maneuver_type, SessionManeuverORM.start_time,
                       SessionManeuverORM.speed_before_kts,
                       SessionManeuverORM.speed_min_kts, SessionManeuverORM.duration_sec,
                       SessionManeuverORM.recovery_time_sec)
                .join(SessionCrewORM,
                      SessionCrewORM.session_id == SessionManeuverORM.session_id)
                .where(SessionCrewORM.user_id == user_id,
                       SessionManeuverORM.rejected.is_(False),
                       SessionManeuverORM.pending.is_(False))
            )
            return [dict(row._mapping) for row in s.execute(q)]

    def session_winds(self, user_id: uuid.UUID) -> "dict[uuid.UUID, float]":
        """Mean true wind speed per session, read off its empirical polar so the
        per-sample wind series never has to be loaded."""
        weight = func.coalesce(PolarPointORM.sample_count, 1)
        with self.Session() as s:
            q = (
                select(PolarPointORM.session_id,
                       func.sum(PolarPointORM.tws_kts * weight) / func.sum(weight))
                .join(SessionCrewORM, SessionCrewORM.session_id == PolarPointORM.session_id)
                .where(SessionCrewORM.user_id == user_id)
                .group_by(PolarPointORM.session_id)
            )
            return {sid: float(tws) for sid, tws in s.execute(q) if tws is not None}

    def outing_days_by_user(self, since: datetime) -> "dict[uuid.UUID, int]":
        """Days out since ``since``, for everyone — only ever compared in
        aggregate."""
        with self.Session() as s:
            q = (
                select(SessionCrewORM.user_id,
                       func.count(func.distinct(func.date(SessionORM.started_at))))
                .join(SessionORM, SessionORM.id == SessionCrewORM.session_id)
                .where(SessionORM.started_at >= since)
                .group_by(SessionCrewORM.user_id)
            )
            return {user_id: days for user_id, days in s.execute(q)}

    def list_achievements(self, user_id: uuid.UUID) -> "list[UserAchievementORM]":
        with self.Session() as s:
            return list(s.scalars(
                select(UserAchievementORM)
                .where(UserAchievementORM.user_id == user_id)
                .order_by(UserAchievementORM.unlocked_at)
            ).all())

    def unlock(self, user_id: uuid.UUID, rows: "list[dict]") -> None:
        """Insert each row; one already there (two requests at once) is left
        untouched."""
        for row in rows:
            with self.Session() as s:
                s.add(UserAchievementORM(user_id=user_id, **row))
                try:
                    s.commit()
                except IntegrityError:
                    s.rollback()

    def mark_seen(self, user_id: uuid.UUID, now: datetime) -> None:
        with self.Session() as s:
            s.execute(update(UserAchievementORM)
                      .where(UserAchievementORM.user_id == user_id,
                             UserAchievementORM.seen_at.is_(None))
                      .values(seen_at=now))
            s.commit()
