"""The tactical diagram of a quiz question, as data.

A figure is a 100 x 100 plan with the wind coming from the top unless
``wind_from`` says otherwise; ``y`` grows downwards and a heading of 0 points
up. The client draws it as SVG from these numbers and nothing else, so a figure
can never carry markup or a link, and every size here is capped.
"""

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

Coord = Field(ge=0, le=100)
Tone = Literal["a", "b", "c"]


class _Item(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class FigureMark(_Item):
    x: float = Coord
    y: float = Coord
    label: Optional[str] = Field(default=None, max_length=24)


class FigureBoat(_Item):
    x: float = Coord
    y: float = Coord
    heading: float = Field(ge=0, lt=360)
    tone: Tone = "a"
    label: Optional[str] = Field(default=None, max_length=24)


class FigureLine(_Item):
    """A straight guide, such as a layline or the start line."""

    start: "tuple[float, float]"
    end: "tuple[float, float]"
    dashed: bool = True
    label: Optional[str] = Field(default=None, max_length=24)


class FigurePath(_Item):
    """A route a boat sails or could sail."""

    points: "list[tuple[float, float]]" = Field(min_length=2, max_length=24)
    tone: Tone = "a"
    dashed: bool = False


class FigureNote(_Item):
    x: float = Coord
    y: float = Coord
    text: str = Field(min_length=1, max_length=24)


class QuizFigureModel(_Item):
    alt_it: str = Field(min_length=1, max_length=400)
    alt_en: Optional[str] = Field(default=None, max_length=400)
    wind_from: float = Field(default=0, ge=0, lt=360)
    wind_label: Optional[str] = Field(default=None, max_length=24)
    marks: "list[FigureMark]" = Field(default_factory=list, max_length=12)
    lines: "list[FigureLine]" = Field(default_factory=list, max_length=10)
    paths: "list[FigurePath]" = Field(default_factory=list, max_length=8)
    boats: "list[FigureBoat]" = Field(default_factory=list, max_length=8)
    notes: "list[FigureNote]" = Field(default_factory=list, max_length=8)
