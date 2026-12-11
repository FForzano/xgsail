"""Quiz question bank and answer log."""

import uuid
from datetime import date

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ...db.models import QuizAnswerORM, QuizDailyORM, QuizQuestionORM, QuizTopicORM


class SqlQuizRepo:
    def __init__(self, session_factory):
        self.Session = session_factory

    def list_topics(self, published_only: bool = False) -> "list[QuizTopicORM]":
        q = select(QuizTopicORM).order_by(QuizTopicORM.position, QuizTopicORM.created_at)
        if published_only:
            q = q.where(QuizTopicORM.published.is_(True))
        with self.Session() as s:
            return list(s.scalars(q))

    def list_questions(self, topic_id: "uuid.UUID | None" = None,
                       published_only: bool = False) -> "list[QuizQuestionORM]":
        """Topic questions only; the question-of-the-day pool is ``list_daily``.
        With ``published_only`` the topic must be published too."""
        q = (select(QuizQuestionORM).where(QuizQuestionORM.topic_id.is_not(None))
             .order_by(QuizQuestionORM.created_at))
        if topic_id is not None:
            q = q.where(QuizQuestionORM.topic_id == topic_id)
        if published_only:
            q = q.join(QuizTopicORM).where(
                QuizQuestionORM.published.is_(True), QuizTopicORM.published.is_(True))
        with self.Session() as s:
            return list(s.scalars(q))

    def list_daily(self, published_only: bool = False) -> "list[QuizQuestionORM]":
        q = (select(QuizQuestionORM).where(QuizQuestionORM.topic_id.is_(None))
             .order_by(QuizQuestionORM.created_at))
        if published_only:
            q = q.where(QuizQuestionORM.published.is_(True))
        with self.Session() as s:
            return list(s.scalars(q))

    def get_topic(self, topic_id: uuid.UUID) -> "QuizTopicORM | None":
        with self.Session() as s:
            return s.get(QuizTopicORM, topic_id)

    def get_question(self, question_id: uuid.UUID) -> "QuizQuestionORM | None":
        with self.Session() as s:
            return s.get(QuizQuestionORM, question_id)

    def create_topic(self, fields: dict) -> QuizTopicORM:
        return self._create(QuizTopicORM, fields)

    def create_question(self, fields: dict) -> QuizQuestionORM:
        return self._create(QuizQuestionORM, fields)

    def update_topic(self, topic_id: uuid.UUID, fields: dict) -> "QuizTopicORM | None":
        return self._update(QuizTopicORM, topic_id, fields)

    def update_question(self, question_id: uuid.UUID, fields: dict) -> "QuizQuestionORM | None":
        return self._update(QuizQuestionORM, question_id, fields)

    def delete_topic(self, topic_id: uuid.UUID) -> bool:
        return self._delete(QuizTopicORM, topic_id)

    def delete_question(self, question_id: uuid.UUID) -> bool:
        return self._delete(QuizQuestionORM, question_id)

    def add_answer(self, user_id: uuid.UUID, question_id: uuid.UUID, choice: int,
                   correct: bool, day: "date | None" = None) -> bool:
        """False when the question of that ``day`` was already answered."""
        try:
            self._create(QuizAnswerORM, {"user_id": user_id, "question_id": question_id,
                                         "choice": choice, "correct": correct, "day": day})
        except IntegrityError:
            return False
        return True

    def answers(self, user_id: uuid.UUID) -> "list[tuple]":
        """Round answers; the question of the day has its own log."""
        q = (select(QuizAnswerORM.question_id, QuizAnswerORM.correct, QuizAnswerORM.answered_at)
             .where(QuizAnswerORM.user_id == user_id, QuizAnswerORM.day.is_(None))
             .order_by(QuizAnswerORM.answered_at))
        with self.Session() as s:
            return [tuple(row) for row in s.execute(q)]

    def daily_question_id(self, day: date) -> "uuid.UUID | None":
        with self.Session() as s:
            row = s.get(QuizDailyORM, day)
            return row and row.question_id

    def daily_history(self) -> "dict[uuid.UUID, date]":
        """Each daily question's latest day."""
        with self.Session() as s:
            rows = s.execute(select(QuizDailyORM.question_id, QuizDailyORM.day))
            history: "dict[uuid.UUID, date]" = {}
            for question_id, day in rows:
                history[question_id] = max(day, history.get(question_id, day))
            return history

    def assign_daily(self, day: date, question_id: uuid.UUID) -> uuid.UUID:
        """First writer wins, so two simultaneous first requests agree."""
        try:
            self._create(QuizDailyORM, {"day": day, "question_id": question_id})
        except IntegrityError:
            return self.daily_question_id(day)
        return question_id

    def daily_answers(self, user_id: uuid.UUID, first: date, last: date) -> "dict[date, tuple]":
        """``{day: (choice, correct)}`` for the days in ``first..last``."""
        q = select(QuizAnswerORM.day, QuizAnswerORM.choice, QuizAnswerORM.correct).where(
            QuizAnswerORM.user_id == user_id, QuizAnswerORM.day.between(first, last))
        with self.Session() as s:
            return {day: (choice, correct) for day, choice, correct in s.execute(q)}

    def _create(self, model, fields: dict):
        with self.Session() as s:
            row = model(**fields)
            s.add(row)
            s.commit()
            s.refresh(row)
            return row

    def _update(self, model, row_id: uuid.UUID, fields: dict):
        with self.Session() as s:
            row = s.get(model, row_id)
            if row is None:
                return None
            for key, value in fields.items():
                setattr(row, key, value)
            s.commit()
            s.refresh(row)
            return row

    def _delete(self, model, row_id: uuid.UUID) -> bool:
        with self.Session() as s:
            row = s.get(model, row_id)
            if row is None:
                return False
            s.delete(row)
            s.commit()
            return True
