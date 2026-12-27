"""``/api/quiz`` bodies. The bank is plain text: the client renders it as text."""

import uuid
from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .quiz_figure import QuizFigureModel, with_kind

Icon = Literal["wind", "maneuver", "boat", "rules", "race", "safety"]


class _Trimmed(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


class QuizContentModel(_Trimmed):
    prompt: str = Field(min_length=1, max_length=500)
    options: "list[str]" = Field(min_length=2, max_length=4)
    explanation: str = Field(default="", max_length=1000)
    # One figure per option (None for a plain one), so a question can ask
    # "which of these flags...". Only the Italian content carries them: the
    # drawings do not change with the language.
    option_figures: "Optional[list[Optional[QuizFigureModel]]]" = None

    @field_validator("option_figures", mode="before")
    @classmethod
    def _kinds(cls, figures):
        return [with_kind(f) for f in figures] if isinstance(figures, list) else figures

    @model_validator(mode="after")
    def _aligned(self):
        if self.option_figures is not None and len(self.option_figures) != len(self.options):
            raise ValueError("option_figures needs one entry per option")
        return self

    @field_validator("options")
    @classmethod
    def _filled(cls, options):
        if any(not o or len(o) > 200 for o in options):
            raise ValueError("every option needs 1 to 200 characters")
        return options


class QuizQuestionModel(_Trimmed):
    """The whole question: an edit replaces it, so the two languages and the
    right answer can never drift apart."""

    # None: a question of the day.
    topic_id: Optional[uuid.UUID] = None
    content_it: QuizContentModel
    content_en: Optional[QuizContentModel] = None
    correct_index: int = Field(ge=0, le=3)
    source_ref: Optional[str] = Field(default=None, max_length=100)
    figure: Optional[QuizFigureModel] = None
    published: bool = False

    @field_validator("figure", mode="before")
    @classmethod
    def _kind(cls, figure):
        return with_kind(figure)

    @model_validator(mode="after")
    def _consistent(self):
        count = len(self.content_it.options)
        if self.correct_index >= count:
            raise ValueError("correct_index does not name an option")
        if self.content_en and len(self.content_en.options) != count:
            raise ValueError("both languages need the same number of options")
        return self


class QuizTopicModel(_Trimmed):
    title_it: str = Field(min_length=1, max_length=80)
    title_en: Optional[str] = Field(default=None, max_length=80)
    description_it: Optional[str] = Field(default=None, max_length=200)
    description_en: Optional[str] = Field(default=None, max_length=200)
    icon: Icon
    position: int = 0
    published: bool = False


class QuizAnswerModel(BaseModel):
    question_id: uuid.UUID
    choice: int = Field(ge=0, le=3)


class QuizDailyAnswerModel(BaseModel):
    day: date
    choice: int = Field(ge=0, le=3)
