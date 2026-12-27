"""Sailing quiz: playing it (any signed-in user) and keeping the question bank
(superadmin, under ``/manage``). A question never leaves with its answer until
the sailor has committed to one."""

import uuid
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Request

from ..auth import require_superadmin, require_user, verify_csrf
from ..schemas import QuizAnswerModel, QuizDailyAnswerModel, QuizQuestionModel, QuizTopicModel
from ..services import quiz
from ._common import repos

router = APIRouter(prefix="/api/quiz", tags=["quiz"])


def _state(user) -> dict:
    return quiz.states(repos.quiz.answers(user.id))


def _fields(body: QuizQuestionModel) -> dict:
    """``figure`` is a JSON column, so it goes in as plain lists and numbers."""
    return {**body.model_dump(exclude={"figure"}),
            "figure": body.figure and body.figure.model_dump(mode="json")}


def _asked(content: "dict | None", figures: "list | None" = None) -> "dict | None":
    """What a sailor may see before answering. The option drawings are shared
    by both languages, so both sides take them from the Italian content."""
    return content and {"prompt": content["prompt"], "options": content["options"],
                        "option_figures": figures}


def _both(question) -> dict:
    figures = question.content_it.get("option_figures")
    return {"content_it": _asked(question.content_it, figures),
            "content_en": _asked(question.content_en, figures)}


@router.get("")
def overview(request: Request):
    user = require_user(request)
    state = _state(user)
    by_topic: "dict[uuid.UUID, list]" = {}
    for question in repos.quiz.list_questions(published_only=True):
        by_topic.setdefault(question.topic_id, []).append(question.id)
    topics = [
        {**topic.to_dict(), **quiz.progress(by_topic[topic.id], state)}
        for topic in repos.quiz.list_topics(published_only=True) if topic.id in by_topic
    ]
    return {
        "topics": topics,
        "last_answered_at": max((s.last_answered_at for s in state.values()), default=None),
    }


@router.get("/round")
def new_round(request: Request, topic_id: "uuid.UUID | None" = None):
    user = require_user(request)
    questions = {q.id: q for q in repos.quiz.list_questions(topic_id, published_only=True)}
    return [
        {"id": q.id, "topic_id": q.topic_id, **_both(q), "figure": q.figure}
        for q in (questions[i] for i in quiz.pick_round(list(questions), _state(user)))
    ]


@router.post("/answers")
def answer(body: QuizAnswerModel, request: Request):
    verify_csrf(request)
    user = require_user(request)
    question = repos.quiz.get_question(body.question_id)
    topic = question and question.topic_id and repos.quiz.get_topic(question.topic_id)
    if not topic or not question.published or not topic.published:
        raise HTTPException(404, "Question not found")
    if body.choice >= len(question.content_it["options"]):
        raise HTTPException(422, "No such option")
    correct = body.choice == question.correct_index
    repos.quiz.add_answer(user.id, question.id, body.choice, correct)
    return _verdict(question, correct)


def _verdict(question, correct: bool) -> dict:
    return {
        "correct": correct,
        "correct_index": question.correct_index,
        "explanation_it": question.content_it.get("explanation", ""),
        "explanation_en": (question.content_en or {}).get("explanation", ""),
        "source_ref": question.source_ref,
    }


def _day(day: date) -> date:
    """The sailor's own calendar day, so it may be a day either side of the
    server's; anything further would let a client read ahead."""
    today = datetime.now(timezone.utc).date()
    if abs((day - today).days) > 1:
        raise HTTPException(422, "Not today")
    return day


@router.get("/daily")
def daily(day: date, request: Request):
    user = require_user(request)
    question = quiz.daily_question(repos.quiz, _day(day))
    week = repos.quiz.daily_answers(user.id, day - timedelta(days=6), day)
    return {
        "day": day,
        "question": question and {
            "id": question.id,
            **_both(question),
            "figure": question.figure,
        },
        "answer": {"choice": week[day][0], **_verdict(question, week[day][1])}
        if question and day in week else None,
        "week": [
            {"day": d, "correct": week[d][1] if d in week else None}
            for d in (day - timedelta(days=n) for n in range(6, -1, -1))
        ],
    }


@router.post("/daily")
def answer_daily(body: QuizDailyAnswerModel, request: Request):
    verify_csrf(request)
    user = require_user(request)
    question = quiz.daily_question(repos.quiz, _day(body.day))
    if not question:
        raise HTTPException(404, "No question today")
    if body.choice >= len(question.content_it["options"]):
        raise HTTPException(422, "No such option")
    correct = body.choice == question.correct_index
    if not repos.quiz.add_answer(user.id, question.id, body.choice, correct, body.day):
        raise HTTPException(409, "Already answered today")
    return _verdict(question, correct)


def _admin(request: Request, write: bool = False) -> None:
    if write:
        verify_csrf(request)
    require_superadmin(request)


def _found(row):
    if not row:
        raise HTTPException(404, "Not found")
    return row


def _topic_or_daily(body: QuizQuestionModel) -> None:
    if body.topic_id is not None:
        _found(repos.quiz.get_topic(body.topic_id))


@router.get("/manage/topics")
def manage_topics(request: Request):
    _admin(request)
    counts: "dict[uuid.UUID, int]" = {}
    for question in repos.quiz.list_questions():
        counts[question.topic_id] = counts.get(question.topic_id, 0) + 1
    return [{**t.to_dict(), "total": counts.get(t.id, 0)} for t in repos.quiz.list_topics()]


@router.post("/manage/topics", status_code=201)
def create_topic(body: QuizTopicModel, request: Request):
    _admin(request, write=True)
    return repos.quiz.create_topic(body.model_dump()).to_dict()


@router.patch("/manage/topics/{topic_id}")
def update_topic(topic_id: uuid.UUID, body: QuizTopicModel, request: Request):
    _admin(request, write=True)
    return _found(repos.quiz.update_topic(topic_id, body.model_dump())).to_dict()


@router.delete("/manage/topics/{topic_id}", status_code=204)
def delete_topic(topic_id: uuid.UUID, request: Request):
    _admin(request, write=True)
    _found(repos.quiz.delete_topic(topic_id))


@router.get("/manage/topics/{topic_id}/questions")
def manage_questions(topic_id: uuid.UUID, request: Request):
    _admin(request)
    return [q.to_dict() for q in repos.quiz.list_questions(topic_id)]


@router.get("/manage/daily/questions")
def manage_daily(request: Request):
    _admin(request)
    return [q.to_dict() for q in repos.quiz.list_daily()]


@router.post("/manage/questions", status_code=201)
def create_question(body: QuizQuestionModel, request: Request):
    _admin(request, write=True)
    _topic_or_daily(body)
    return repos.quiz.create_question(_fields(body)).to_dict()


@router.patch("/manage/questions/{question_id}")
def update_question(question_id: uuid.UUID, body: QuizQuestionModel, request: Request):
    _admin(request, write=True)
    _topic_or_daily(body)
    return _found(repos.quiz.update_question(question_id, _fields(body))).to_dict()


@router.delete("/manage/questions/{question_id}", status_code=204)
def delete_question(question_id: uuid.UUID, request: Request):
    _admin(request, write=True)
    _found(repos.quiz.delete_question(question_id))
