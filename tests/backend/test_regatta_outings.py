"""Which recordings count as a sailor's regatta day
(``services/regatta_outings`` over ``SqlRaceRepo.regatta_links``).

Database-free, following ``test_activity_outing_summaries.py``: in-memory
SQLite with the real repository over the real ORM tables.
"""

import uuid
from datetime import date, datetime

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.db.base import Base
from backend.db.models import (
    ActivityORM,
    BoatORM,
    RaceDayORM,
    RaceORM,
    RegattaEntryORM,
    RegattaORM,
    SessionORM,
)
from backend.repositories.sql.race_repo import SqlRaceRepo
from backend.services.regatta_outings import match

DAY = date(2026, 7, 12)


@pytest.fixture
def db():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine, tables=[
        BoatORM.__table__, ActivityORM.__table__, SessionORM.__table__,
        RegattaORM.__table__, RegattaEntryORM.__table__,
        RaceDayORM.__table__, RaceORM.__table__,
    ])
    return sessionmaker(bind=engine, future=True, expire_on_commit=False)


def _add(db, row):
    with db() as s:
        s.add(row)
        s.commit()
    return row


@pytest.fixture
def world(db):
    boat = _add(db, BoatORM(name="Aria", sail_number="ITA 1"))
    regatta = _add(db, RegattaORM(name="Estiva", club_id=uuid.uuid4()))
    day = _add(db, RaceDayORM(regatta_id=regatta.id, date=DAY))
    race = _add(db, RaceORM(race_day_id=day.id, race_number=1))
    return {"boat": boat, "regatta": regatta, "day": day, "race": race}


def _session(db, boat, started_at, **activity):
    act = _add(db, ActivityORM(**{"type": "solo", **activity}))
    return _add(db, SessionORM(activity_id=act.id, boat_id=boat.id, started_at=started_at))


def _enter(db, world):
    _add(db, RegattaEntryORM(regatta_id=world["regatta"].id, boat_id=world["boat"].id))


def _match(db, sessions, **kwargs):
    links = SqlRaceRepo(db).regatta_links([s.id for s in sessions])
    return match({s.id: s.started_at for s in sessions}, links, **kwargs)


def test_solo_outing_of_an_entered_boat_on_the_race_day(db, world):
    _enter(db, world)
    sess = _session(db, world["boat"], datetime(2026, 7, 12, 11))
    assert _match(db, [sess]) == {sess.id: (world["regatta"].id, world["day"].id)}


def test_outing_on_another_date_or_unentered_boat_stays_a_plain_outing(db, world):
    other_day = _session(db, world["boat"], datetime(2026, 7, 11, 11))
    assert _match(db, [other_day]) == {}
    unentered = _session(db, world["boat"], datetime(2026, 7, 12, 11))
    assert _match(db, [unentered]) == {}


def test_date_is_the_sailors_local_one(db, world):
    _enter(db, world)
    sess = _session(db, world["boat"], datetime(2026, 7, 11, 23, 30))
    assert _match(db, [sess]) == {}
    assert sess.id in _match(db, [sess], tz_offset_minutes=120)


def test_attached_to_a_race_needs_no_start_list_or_date(db, world):
    sess = _session(db, world["boat"], datetime(2026, 7, 13, 11),
                    type="race", race_id=world["race"].id)
    assert _match(db, [sess]) == {sess.id: (world["regatta"].id, world["day"].id)}


def test_training_on_a_race_day_is_not_the_regatta(db, world):
    _enter(db, world)
    sess = _session(db, world["boat"], datetime(2026, 7, 12, 11), type="training")
    assert _match(db, [sess]) == {}
