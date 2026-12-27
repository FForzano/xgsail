"""Sailing quiz: progress rules, round selection, the starter bank, the bank
repository and the question DTO. Database-free (in-memory SQLite); the router
itself needs a live Postgres to import, so only its gating is checked, from
source."""

import ast
import importlib
import json
import pathlib
import random
import uuid
from datetime import date, datetime, timedelta, timezone

import pytest
from alembic.migration import MigrationContext
from alembic.operations import Operations
from pydantic import ValidationError
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from backend.db.base import Base
from backend.db.models import (
    ImageORM, QuizAnswerORM, QuizDailyORM, QuizQuestionORM, QuizTopicORM, UserORM,
)
from backend.repositories.sql.quiz_repo import SqlQuizRepo
from backend.schemas.quiz import QuizQuestionModel, QuizTopicModel
from backend.services import quiz

starter = importlib.import_module("backend.alembic.versions.0072_quiz_starter_bank")
NOW = datetime(2026, 1, 1, tzinfo=timezone.utc)
ROUTER = pathlib.Path(__file__).resolve().parents[2] / "backend" / "routers" / "quiz.py"


@pytest.fixture
def repo():
    engine = create_engine("sqlite:///:memory:")

    @event.listens_for(engine, "connect")
    def _foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine, tables=[
        ImageORM.__table__, UserORM.__table__,  # users points at images
        QuizTopicORM.__table__, QuizQuestionORM.__table__, QuizAnswerORM.__table__,
        QuizDailyORM.__table__,
    ])
    return SqlQuizRepo(sessionmaker(bind=engine, future=True))


def _answers(*rows):
    return [(q, ok, NOW + timedelta(minutes=i)) for i, (q, ok) in enumerate(rows)]


def test_a_learned_question_stays_learned_but_returns_to_review():
    state = quiz.states(_answers(("a", False), ("a", True), ("a", False), ("b", False)))

    assert (state["a"].learned, state["a"].to_review) == (True, True)
    assert (state["b"].learned, state["b"].to_review) == (False, True)
    assert quiz.progress(["a", "b", "c"], state) == {
        "total": 3, "learned": 1, "to_review": 2, "tier": 0}


@pytest.mark.parametrize("learned,total,tier", [
    (0, 10, 0), (3, 10, 0), (4, 10, 1), (7, 10, 2), (9, 10, 2), (10, 10, 3), (0, 0, 0),
])
def test_tiers(learned, total, tier):
    assert quiz.tier_of(learned, total) == tier


def test_a_round_takes_mistakes_then_unseen_then_the_stalest():
    state = quiz.states(_answers(("old", True), ("recent", True), ("wrong", False)))
    ids = ["recent", "old", "new", "wrong"]

    for seed in range(5):
        assert set(quiz.pick_round(ids, state, 2, random.Random(seed))) == {"wrong", "new"}
        assert set(quiz.pick_round(ids, state, 3, random.Random(seed))) == {"wrong", "new", "old"}


def _run(repo, step):
    with repo.Session() as s, s.begin():
        with Operations.context(MigrationContext.configure(s.connection())):
            getattr(starter, step)()


def test_the_starter_bank_is_inserted_once_as_valid_rows(repo):
    topics = json.loads(starter.BANK.read_text(encoding="utf-8"))["topics"]
    _run(repo, "upgrade")
    _run(repo, "upgrade")

    assert [t.title_it for t in repo.list_topics(published_only=True)] == [
        t["title"]["it"] for t in topics]
    stored = repo.list_questions(published_only=True)
    assert [q.content_it["prompt"] for q in stored] == [
        q["it"]["prompt"] for t in topics for q in t["questions"]]
    for q in stored:
        QuizQuestionModel.model_validate(q, from_attributes=True)
        assert len(set(q.content_it["options"])) == len(q.content_it["options"])


def test_the_starter_bank_brings_a_pool_of_daily_questions(repo):
    _run(repo, "upgrade")

    pool = repo.list_daily(published_only=True)

    assert len(pool) == len(json.loads(starter.BANK.read_text(encoding="utf-8"))["daily"]) >= 30
    for q in pool:
        QuizQuestionModel.model_validate(q, from_attributes=True)
        assert q.topic_id is None and q.correct_index == 0
    assert not {q.id for q in pool} & {q.id for q in repo.list_questions()}


def test_removing_the_starter_bank_leaves_the_admins_topics(repo):
    _run(repo, "upgrade")
    mine = _topic(repo)

    _run(repo, "downgrade")

    assert [t.id for t in repo.list_topics()] == [mine.id]
    assert repo.list_questions() == [] and repo.list_daily() == []


def _topic(repo, published=True):
    fields = QuizTopicModel(title_it="Nodi", icon="boat", published=published).model_dump()
    return repo.create_topic(fields)


def _question(repo, topic, published=True):
    content = {"prompt": "?", "options": ["a", "b"], "explanation": ""}
    return repo.create_question(QuizQuestionModel(
        topic_id=topic.id, content_it=content, correct_index=1, published=published,
    ).model_dump())


def test_drafts_and_questions_of_draft_topics_are_not_played(repo):
    live, draft = _topic(repo), _topic(repo, published=False)
    visible = _question(repo, live)
    _question(repo, live, published=False)
    _question(repo, draft)

    assert [q.id for q in repo.list_questions(published_only=True)] == [visible.id]
    assert len(repo.list_questions(live.id)) == 2


def test_deleting_a_topic_takes_its_questions_and_answers(repo):
    topic = _topic(repo)
    question = _question(repo, topic)
    user_id = uuid.uuid4()
    with repo.Session() as s:
        s.add(UserORM(id=user_id, email="a@example.org", password_hash="x"))
        s.commit()
    repo.add_answer(user_id, question.id, 1, True)

    assert repo.delete_topic(topic.id)

    assert repo.list_questions() == [] and repo.answers(user_id) == []
    assert not repo.delete_topic(topic.id)


@pytest.mark.parametrize("change", [
    {"correct_index": 2},
    {"content_it": {"prompt": "?", "options": ["only"]}},
    {"content_it": {"prompt": "?", "options": ["a", "  "]}},
    {"content_it": {"prompt": " ", "options": ["a", "b"]}},
    {"content_en": {"prompt": "?", "options": ["a", "b", "c"]}},
])
def test_incoherent_questions_are_refused(change):
    body = {"topic_id": uuid.uuid4(), "correct_index": 0,
            "content_it": {"prompt": "?", "options": ["a", "b"]}, **change}
    with pytest.raises(ValidationError):
        QuizQuestionModel(**body)


def test_every_bank_management_handler_is_superadmin_gated():
    source = ast.parse(ROUTER.read_text(encoding="utf-8"))
    managed = 0
    for node in source.body:
        if not isinstance(node, ast.FunctionDef) or not node.decorator_list:
            continue
        route = node.decorator_list[0]
        if not route.args or not route.args[0].value.startswith("/manage"):
            continue
        managed += 1
        first = node.body[0].value
        assert first.func.id == "_admin", node.name
        writes = route.func.attr != "get"
        assert any(k.arg == "write" and k.value.value for k in first.keywords) == writes, node.name
    assert managed == 9


def _daily(repo, published=True):
    content = {"prompt": "?", "options": ["a", "b"], "explanation": ""}
    return repo.create_question(QuizQuestionModel(
        content_it=content, correct_index=0, published=published).model_dump())


def _user(repo):
    user_id = uuid.uuid4()
    with repo.Session() as s:
        s.add(UserORM(id=user_id, email=f"{user_id}@example.org", password_hash="x"))
        s.commit()
    return user_id


def test_the_daily_pool_never_leaks_into_rounds_or_topics(repo):
    topic = _topic(repo)
    mine = _question(repo, topic)
    _daily(repo)

    assert [q.id for q in repo.list_questions()] == [mine.id]
    assert [q.id for q in repo.list_questions(published_only=True)] == [mine.id]
    assert len(repo.list_daily()) == 1


def test_a_daily_pick_prefers_unused_then_the_longest_waiting():
    a, b, c = "a", "b", "c"
    assert quiz.pick_daily([a, b, c], {a: date(2026, 1, 3), b: date(2026, 1, 1)}) == c
    assert quiz.pick_daily([a, b], {a: date(2026, 1, 3), b: date(2026, 1, 1)}) == b
    assert quiz.pick_daily([], {}) is None


def test_everybody_gets_the_same_question_all_day_and_the_pool_cycles(repo):
    first, second = _daily(repo), _daily(repo)
    _daily(repo, published=False)
    day = date(2026, 3, 1)

    today = quiz.daily_question(repo, day)
    added = _daily(repo)  # a question added meanwhile must not change today's
    assert quiz.daily_question(repo, day).id == today.id

    tomorrow = quiz.daily_question(repo, day + timedelta(days=1))
    assert {today.id, tomorrow.id} == {first.id, second.id}
    assert quiz.daily_question(repo, day + timedelta(days=2)).id == added.id
    assert quiz.daily_question(repo, day + timedelta(days=3)).id == today.id


def test_no_daily_question_without_a_published_pool(repo):
    _daily(repo, published=False)

    assert quiz.daily_question(repo, date(2026, 3, 1)) is None


def test_the_daily_question_is_answered_once_per_day_and_kept_out_of_rounds(repo):
    user_id, question = _user(repo), _daily(repo)
    day = date(2026, 3, 1)

    assert repo.add_answer(user_id, question.id, 0, True, day)
    assert not repo.add_answer(user_id, question.id, 1, False, day)
    assert repo.add_answer(user_id, question.id, 1, False, day + timedelta(days=1))

    assert repo.daily_answers(user_id, day, day + timedelta(days=1)) == {
        day: (0, True), day + timedelta(days=1): (1, False)}
    assert repo.answers(user_id) == []


def test_ordinary_answers_are_not_limited_to_one_a_day(repo):
    user_id, question = _user(repo), _question(repo, _topic(repo))

    assert repo.add_answer(user_id, question.id, 0, False)
    assert repo.add_answer(user_id, question.id, 1, True)
    assert len(repo.answers(user_id)) == 2


def _figure(**extra):
    return {"alt_it": "Una boa e una barca.", "marks": [{"x": 50, "y": 10}],
            "boats": [{"x": 50, "y": 60, "heading": 315}], **extra}


def _with_figure(figure):
    return QuizQuestionModel.model_validate({
        "topic_id": str(uuid.uuid4()),
        "content_it": {"prompt": "?", "options": ["a", "b"]},
        "correct_index": 0, "figure": figure})


def test_a_figure_is_data_with_capped_size_and_no_extras():
    assert _with_figure(_figure()).figure.boats[0].tone == "a"
    assert _with_figure(None).figure is None
    for bad in (
        _figure(marks=[{"x": 101, "y": 0}]),
        _figure(boats=[{"x": 1, "y": 1, "heading": 360}]),
        _figure(marks=[{"x": 1, "y": 1}] * 13),
        _figure(paths=[{"points": [[1, 1]]}]),
        _figure(onclick="x"),
        _figure(notes=[{"x": 1, "y": 1, "text": "<script>alert(1)</script>" * 2}]),
        {"marks": []},
    ):
        with pytest.raises(ValueError):
            _with_figure(bad)


def test_a_figure_without_a_kind_is_a_tactical_plan_and_dumps_with_one():
    figure = _with_figure(_figure()).figure
    assert figure.kind == "tactic"
    assert figure.model_dump(mode="json")["kind"] == "tactic"


def test_each_kind_of_figure_is_checked_for_its_own_fields():
    ok = [
        {"kind": "flag", "alt_it": "x", "flags": [{"code": "N"}]},
        {"kind": "flag", "alt_it": "x", "flags": [
            {"field": "blue", "layers": [{"shape": "rect", "color": "white", "x": 30, "y": 20, "w": 30, "h": 20}]}]},
        {"kind": "knot", "alt_it": "x", "id": "bowline", "step": 2},
        {"kind": "knot", "alt_it": "x", "strands": [{"points": [[1, 1], [9, 9]], "role": "standing"}]},
        {"kind": "parts", "alt_it": "x", "highlight": ["vang"]},
        {"kind": "trim", "alt_it": "x", "telltales": [{"height": 40, "side": "windward", "state": "lifting"}]},
        {"kind": "buoy", "alt_it": "x", "types": ["north"]},
    ]
    for figure in ok:
        assert _with_figure(figure).figure.kind == figure["kind"]
    for bad in (
        {"kind": "flag", "alt_it": "x", "flags": [{"code": "N1"}]},
        {"kind": "flag", "alt_it": "x", "flags": [{"code": "N", "field": "red"}]},
        {"kind": "flag", "alt_it": "x", "flags": []},
        {"kind": "flag", "alt_it": "x", "flags": [{"field": "red", "layers": [
            {"shape": "rect", "color": "pink", "x": 0, "y": 0, "w": 1, "h": 1}]}]},
        {"kind": "knot", "alt_it": "x"},
        {"kind": "knot", "alt_it": "x", "id": "bowline", "strands": [{"points": [[1, 1], [2, 2]]}]},
        {"kind": "parts", "alt_it": "x", "highlight": ["wing"]},
        {"kind": "trim", "alt_it": "x", "telltales": []},
        {"kind": "buoy", "alt_it": "x", "types": ["flying"]},
        {"kind": "video", "alt_it": "x"},
    ):
        with pytest.raises(ValueError):
            _with_figure(bad)


def test_options_can_carry_a_figure_each():
    flag = {"kind": "flag", "alt_it": "N", "flags": [{"code": "N"}]}
    base = {"topic_id": str(uuid.uuid4()), "correct_index": 0}
    q = QuizQuestionModel.model_validate({
        **base, "content_it": {"prompt": "?", "options": ["1", "2"], "option_figures": [flag, None]}})
    assert q.content_it.option_figures[0].flags[0].code == "N"
    with pytest.raises(ValueError):
        QuizQuestionModel.model_validate({
            **base, "content_it": {"prompt": "?", "options": ["1", "2"], "option_figures": [flag]}})


def test_the_starter_bank_ships_some_tactical_figures(repo):
    _run(repo, "upgrade")
    drawn = [q for q in repo.list_questions(published_only=True) if q.figure]
    assert len(drawn) >= 3
    for q in drawn:
        assert QuizQuestionModel.model_validate(q, from_attributes=True).figure.alt_en
