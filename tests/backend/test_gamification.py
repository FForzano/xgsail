import uuid
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from backend import gamification as game
from backend.db.base import Base
from backend.db.models import (
    ActivityORM, BoatClassORM, BoatORM, PolarPointORM, SessionCrewORM, SessionManeuverORM,
    SessionORM, SessionStatsORM, UserAchievementORM,
)
from backend.repositories.sql.gamification_repo import SqlGamificationRepo
from backend.services import gamification as service

LOA = 4.7


# (speed kept, seconds): each pair scores the same on both measures.
GOOD, PERFECT, BAD = (0.65, 15), (1.0, 0), (0.1, 90)


def _maneuver(time, quality=GOOD, speed=4.0, kind="tack"):
    kept, seconds = quality
    return game.Maneuver(kind, time, speed, kept * speed, seconds)


def _tacks(n, quality, speed=4.0, gap=60):
    return tuple(_maneuver(i * gap, quality, speed) for i in range(n))


def _session(day, maneuvers=(), **overrides):
    fields = {"tws_kts": 11.0, "hull": "monohull", "class_name": "470",
              "duration_s": 3600, "distance_m": 3 * game.MILE_M, "is_race": False,
              **overrides}
    return game.SessionRecord(
        session_id=uuid.uuid4(), started_at=day,
        maneuvers=maneuvers, **fields)


def _day(n, year=2026):
    return datetime(year, 6, 1, 14) + timedelta(days=n)


def test_families():
    assert game.family_of("470", "monohull") == "dinghy"
    assert game.family_of("Hobie 16", "multihull") == "beach_cat"
    assert game.family_of("F18", "multihull") == "sport_cat"
    assert game.family_of("Wingfoil", "monohull") is None
    assert game.family_of("470", None) is None


def test_score_weighs_speed_and_time_equally():
    assert game.score(1.0, 0, "dinghy", "tack") == 100
    assert game.score(0.8, 10, "dinghy", "tack", "medium") == 90
    assert game.score(0.5, 20, "dinghy", "tack", "medium") == 50
    assert game.score(0.1, 90, "dinghy", "tack", "medium") == 0
    # Fast but slow to rebuild speed is only half a good tack.
    assert game.score(1.0, 90, "dinghy", "tack") == 50
    assert game.score(0.5, 20, "dinghy", "tack", "light") > 50
    kept, seconds = game.limits_for_score(70, "dinghy", "tack")
    assert kept == pytest.approx(0.65) and seconds == pytest.approx(15)


def test_only_real_maneuvers_count():
    session = _session(_day(0), (
        _maneuver(0),
        _maneuver(5),
        _maneuver(60, speed=0.5),
        _maneuver(120, kind="course_change"),
    ))
    assert len(game.valid_maneuvers(session)) == 1


def test_first_outings_unlock_the_skill_and_medals():
    replay = game.replay_history([_session(_day(i), _tacks(5, GOOD)) for i in range(3)])
    state = replay.skills[("tack", "monohull")]
    assert state.level == 2  # median 70, but level 3 asks for five outings
    assert state.form == pytest.approx(70)
    first, second = replay.outings[0], replay.outings[1]
    assert ("first_outing", 1) in first.unlocked and ("clean_series", 1) in first.unlocked
    assert first.goal.kind == "count" and first.goal_met
    assert first.xp == game.XP_PRESENCE + game.XP_GOAL
    assert second.goal.skill == "gybe"  # the skill still at zero
    assert not second.goal_met


def test_a_split_day_is_one_outing_and_short_trips_give_nothing():
    split = game.replay_history([_session(_day(0)), _session(_day(0) + timedelta(hours=3))])
    assert split.counters["outings"] == 1 and split.xp == game.XP_PRESENCE
    short = game.replay_history([_session(_day(0), duration_s=600)])
    assert short.counters["outings"] == 0 and short.xp == 0


def test_level_survives_a_pause_and_comeback_outings_do_not_count():
    history = [_session(_day(i), _tacks(5, GOOD)) for i in range(5)]
    history += [_session(_day(200 + i), _tacks(5, BAD)) for i in range(3)]
    state = game.replay_history(history).skills[("tack", "monohull")]
    assert state.level == 3
    assert len(state.history) == 6


def test_high_levels_need_wind_variety_and_two_years():
    one_wind = [_session(_day(i), _tacks(5, PERFECT)) for i in range(25)]
    assert game.replay_history(one_wind).skills[("tack", "monohull")].level == 4
    winds = (6.0, 11.0, 18.0)
    varied = [_session(_day(i), _tacks(5, PERFECT), tws_kts=winds[i % 3]) for i in range(25)]
    assert game.replay_history(varied).skills[("tack", "monohull")].level == 6
    varied += [_session(_day(i, 2027), _tacks(5, PERFECT), tws_kts=winds[i % 3]) for i in range(25)]
    assert game.replay_history(varied).skills[("tack", "monohull")].level == 8


def test_streak_tolerates_two_empty_weeks():
    replay = game.replay_history([_session(_day(0)), _session(_day(21))])
    assert replay.streak == 2
    assert game.current_streak(replay, _day(21 + 14).date()) == (2, 1, False)
    assert game.current_streak(replay, _day(21 + 28).date()) == (0, 2, False)
    assert game.replay_history([_session(_day(0)), _session(_day(28))]).streak == 1


def test_grades_have_three_steps_each():
    steps = game.grade_steps()
    assert steps[0] == ("mozzo", 1, 0) and len(steps) == 18
    assert steps[game.grade_index(800)][:2] == ("gabbiere", 1)


def test_unclassed_boat_earns_activity_only():
    replay = game.replay_history(
        [_session(_day(0), _tacks(6, GOOD), hull=None, class_name=None)])
    assert replay.skills == {} and game.next_goal(replay) is None
    assert ("first_outing", 1) in replay.outings[0].unlocked


def test_goal_is_never_easier_than_current_form():
    replay = game.Replay(last_hull="monohull")
    for skill in game.SKILLS:
        replay.skills[(skill, "monohull")] = game.SkillState(
            level=4, history=[game.SkillEntry(_day(0).date(), 79, 0.72, 13, "medium")],
            family="dinghy")
    assert game.next_goal(replay).target == 79


def test_streak_pays_from_the_second_week_up_to_a_ceiling():
    weekly = game.replay_history([_session(_day(7 * i)) for i in range(7)])
    assert [o.xp_streak for o in weekly.outings] == [0, 5, 10, 15, 20, 20, 20]
    assert weekly.xp == 7 * game.XP_PRESENCE + 90
    same_week = game.replay_history([_session(_day(0)), _session(_day(7)), _session(_day(8))])
    assert [o.xp_streak for o in same_week.outings] == [0, 5, 0]
    broken = game.replay_history([_session(_day(0)), _session(_day(60))])
    assert broken.outings[1].xp_streak == 0


def test_experience_medals():
    mates = frozenset(range(5))
    sessions = [
        _session(_day(0), tws_kts=18.0, duration_s=4 * 3600, boat_id="a", crewmates=mates),
        _session(_day(1), tws_kts=11.0, distance_m=21 * game.MILE_M, boat_id="b"),
        _session(_day(2), tws_kts=6.0, boat_id="c", hull="multihull", class_name="F18"),
        _session(_day(3), duration_s=60, boat_id="d"),
    ]
    replay = game.replay_history(sessions)
    unlocked = {medal for o in replay.outings for medal, _ in o.unlocked}
    assert {"strong_wind", "long_day", "big_day", "all_winds", "boats_3", "crew_5",
            "both_hulls"} <= unlocked
    assert replay.counters["boats"] == 3  # a trip too short to count adds nothing


# --- service over a real repo --------------------------------------------------

class _Repos:
    def __init__(self, repo):
        self.gamification = repo


@pytest.fixture
def sailor(monkeypatch):
    engine = create_engine("sqlite://")
    # A Postgres function used by a polar_points CHECK constraint.
    event.listen(engine, "connect", lambda conn, _: conn.create_function(
        "num_nonnulls", -1, lambda *args: sum(a is not None for a in args)))
    tables = [m.__table__ for m in (
        ActivityORM, BoatClassORM, BoatORM, PolarPointORM, SessionCrewORM,
        SessionManeuverORM, SessionORM, SessionStatsORM, UserAchievementORM)]
    Base.metadata.create_all(engine, tables=tables)
    factory = sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(service, "get_repos",
                        lambda: _Repos(SqlGamificationRepo(factory)))
    monkeypatch.setattr(service.regatta_outings, "matches", lambda started, **_: {})
    user_id, boat_id, class_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    sessions = []
    with factory() as s:
        s.add(BoatClassORM(id=class_id, name="470", loa_m=LOA, hull_type="monohull"))
        s.add(BoatORM(id=boat_id, name="boat", boat_class_id=class_id))
        for i in range(3):
            sid = uuid.uuid4()
            sessions.append(sid)
            start = datetime(2026, 6, 1 + i, 12, tzinfo=timezone.utc)
            activity_id = uuid.uuid4()
            s.add(ActivityORM(id=activity_id, type="solo", started_at=start))
            s.add(SessionORM(id=sid, boat_id=boat_id, activity_id=activity_id, started_at=start))
            s.add(SessionCrewORM(session_id=sid, user_id=user_id))
            s.add(SessionStatsORM(session_id=sid, duration_s=3600, distance_m=5000))
            s.add(PolarPointORM(session_id=sid, source="empirical", twa_deg=45,
                                tws_kts=10, speed_kts=4, sample_count=10))
            for n in range(5):
                s.add(SessionManeuverORM(
                    session_id=sid, maneuver_type="tack", source="detected",
                    original_maneuver_type="tack",
                    start_time=n * 60.0, end_time=n * 60.0 + 10, duration_sec=10,
                    speed_before_kts=4.0, speed_loss_kts=1.4, speed_min_kts=2.6,
                    speed_after_kts=4, recovery_time_sec=5, heading_change_deg=90))
        s.commit()
    return user_id, sessions


def test_summary_is_idempotent_and_celebrates_once(sailor):
    user_id, sessions = sailor
    now = datetime(2026, 6, 4, tzinfo=timezone.utc)
    first = service.summary(user_id, now=now)
    again = service.summary(user_id, now=now)
    assert first == again
    assert first.grade.xp > 0 and first.streak.weeks == 1
    tack = next(s for s in first.skills if s.key == "tack")
    assert (tack.hull, tack.level, tack.form) == ("monohull", 2, 70)
    assert tack.next.level == 3 and tack.next.outings_needed == 5
    medal = next(m for m in first.medals if m.id == "first_outing")
    assert medal.session_id == sessions[0] and medal.activity_id
    assert "goal:2026-06-01" in {u.id for u in first.unseen}
    service.mark_seen(user_id, now=now)
    assert service.summary(user_id, now=now).unseen == []


def test_outing_debrief_and_privacy(sailor):
    user_id, sessions = sailor
    debrief = service.outing(user_id, sessions[0])
    assert debrief.goal.kind == "count" and debrief.goal_met
    assert debrief.xp == game.XP_PRESENCE + game.XP_GOAL
    assert debrief.skills[0].score == 70
    assert service.outing(uuid.uuid4(), sessions[1]) is None


def test_old_goals_are_not_celebrated(sailor):
    user_id, _ = sailor
    summary = service.summary(user_id, now=datetime(2026, 9, 1, tzinfo=timezone.utc))
    assert summary.unseen
    assert not [u for u in summary.unseen if u.id.startswith(("goal:", "record:"))]


def test_a_recorded_race_day_counts_as_a_regatta(sailor, monkeypatch):
    monkeypatch.setattr(service.regatta_outings, "matches",
                        lambda started, **_: dict.fromkeys(started))
    records = service._records(sailor[0], 0)
    assert records and all(r.is_race for r in records)


def test_unlocked_level_is_never_taken_back(sailor, monkeypatch):
    user_id, _ = sailor
    service.summary(user_id)
    monkeypatch.setattr(service.game, "replay_history", lambda records: game.Replay())
    after = service.summary(user_id)
    assert next(m for m in after.medals if m.id == "first_outing").unlocked_at
    assert (after.grade.key, after.grade.step) == ("mozzo", 2)
    assert next(s for s in after.skills if s.key == "consistency").level == 0


def test_old_maneuver_levels_come_back_without_a_celebration(sailor):
    user_id, _ = sailor
    later = service.summary(user_id, now=datetime(2026, 9, 1, tzinfo=timezone.utc))
    assert next(s for s in later.skills if s.key == "tack").level == 2
    assert not [u for u in later.unseen if u.id.startswith("skill:tack")]
