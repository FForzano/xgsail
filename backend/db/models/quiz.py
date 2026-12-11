"""Sailing quiz: an admin-managed question bank and the log of answers. Progress
is computed from the log on read (``services/quiz.py``), never stored."""

import uuid
from datetime import date, datetime
from typing import Optional

from sqlalchemy import (
    JSON, Boolean, CheckConstraint, Date, DateTime, ForeignKey, Index, Integer, String, func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from ..base import Base, TimestampMixin, UUIDPKMixin, enum_check

QUIZ_ICONS = ("wind", "maneuver", "boat", "rules", "race", "safety")


class QuizTopicORM(UUIDPKMixin, TimestampMixin, Base):
    __tablename__ = "quiz_topics"
    __table_args__ = (enum_check("icon", QUIZ_ICONS),)

    title_it: Mapped[str] = mapped_column(String, nullable=False)
    title_en: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    description_it: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    description_en: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    icon: Mapped[str] = mapped_column(String, nullable=False)
    position: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    published: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("false"))


class QuizQuestionORM(UUIDPKMixin, TimestampMixin, Base):
    __tablename__ = "quiz_questions"
    __table_args__ = (
        CheckConstraint("correct_index >= 0 AND correct_index < 4", name="correct_index_range"),
    )

    # NULL marks a question of the day: it belongs to no topic, so rounds,
    # tiers and "learned" counts never see it.
    topic_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("quiz_topics.id", ondelete="CASCADE"), nullable=True, index=True
    )
    # {"prompt": str, "options": [str], "explanation": str}; ``content_en`` is
    # optional and lists its options in the same order as ``content_it``.
    content_it: Mapped[dict] = mapped_column(JSON, nullable=False)
    content_en: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    correct_index: Mapped[int] = mapped_column(Integer, nullable=False)
    source_ref: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    # A tactical diagram (``schemas/quiz_figure.py``): plain data the client
    # draws, never markup. NULL: a question with text only.
    figure: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    published: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("false"))


class QuizAnswerORM(UUIDPKMixin, Base):
    __tablename__ = "quiz_answers"
    __table_args__ = (
        Index("ix_quiz_answers_user_id_question_id", "user_id", "question_id"),
        # One answer to the question of the day per person and day.
        Index("uq_quiz_answers_user_id_day", "user_id", "day", unique=True),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    question_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("quiz_questions.id", ondelete="CASCADE"), nullable=False
    )
    choice: Mapped[int] = mapped_column(Integer, nullable=False)
    correct: Mapped[bool] = mapped_column(Boolean, nullable=False)
    answered_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    # The sailor's calendar day, set only for the question of the day.
    day: Mapped[Optional[date]] = mapped_column(Date, nullable=True)


class QuizDailyORM(Base):
    """Which question the whole fleet got on a day, fixed on first request."""

    __tablename__ = "quiz_daily"

    day: Mapped[date] = mapped_column(Date, primary_key=True)
    question_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("quiz_questions.id", ondelete="CASCADE"), nullable=False
    )
