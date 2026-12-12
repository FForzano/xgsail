"""The figure of a quiz question, as data.

``kind`` says what is drawn: a tactical plan, signal flags, a knot, the parts
of a boat, the trim of a jib or a buoy. The client draws every kind as SVG from
these numbers and names alone, so a figure can never carry markup or a link,
and every size here is capped. A tactical plan is 100 x 100 with the wind
coming from the top unless ``wind_from`` says otherwise; ``y`` grows downwards
and a heading of 0 points up. Figures stored before ``kind`` existed are
tactical plans: ``with_kind`` adds it on the way in.
"""

from typing import Annotated, Any, Literal, Optional, Union

from pydantic import BaseModel, ConfigDict, Field, model_validator

Coord = Field(ge=0, le=100)
Tone = Literal["a", "b", "c", "n"]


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
    arrow: bool = False
    label: Optional[str] = Field(default=None, max_length=24)


class FigureZone(_Item):
    """A sector of a circle: the no-go zone, a wind shadow, a light's arc.
    Angles run clockwise from the top, like a heading."""

    x: float = Coord
    y: float = Coord
    start: float = Field(ge=0, lt=360)
    end: float = Field(ge=0, lt=360)
    radius: float = Field(gt=0, le=100)
    tone: Tone = "c"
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


class _Figure(_Item):
    alt_it: str = Field(min_length=1, max_length=400)
    alt_en: Optional[str] = Field(default=None, max_length=400)


class TacticFigureModel(_Figure):
    kind: Literal["tactic"] = "tactic"
    wind_from: float = Field(default=0, ge=0, lt=360)
    wind_label: Optional[str] = Field(default=None, max_length=24)
    show_wind: bool = True
    zones: "list[FigureZone]" = Field(default_factory=list, max_length=6)
    marks: "list[FigureMark]" = Field(default_factory=list, max_length=12)
    lines: "list[FigureLine]" = Field(default_factory=list, max_length=10)
    paths: "list[FigurePath]" = Field(default_factory=list, max_length=8)
    boats: "list[FigureBoat]" = Field(default_factory=list, max_length=8)
    notes: "list[FigureNote]" = Field(default_factory=list, max_length=8)


# -- signal flags ----------------------------------------------------------

# The catalogue (geometry and colours) lives in the client; the names are here
# so a typo is refused when the question is saved.
FlagCode = Literal[
    "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P",
    "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "black", "orange", "blue",
]
Color = Literal["red", "blue", "yellow", "black", "white", "orange"]
Outline = Literal["rect", "swallow", "pennant"]
_Span = Field(ge=0, le=120)


class LayerRect(_Item):
    shape: Literal["rect"]
    color: Color
    x: float = _Span
    y: float = _Span
    w: float = Field(gt=0, le=120)
    h: float = Field(gt=0, le=120)


class LayerCircle(_Item):
    shape: Literal["circle"]
    color: Color
    x: float = _Span
    y: float = _Span
    r: float = Field(gt=0, le=60)


class LayerPoly(_Item):
    shape: Literal["poly"]
    color: Color
    points: "list[tuple[float, float]]" = Field(min_length=3, max_length=12)


Layer = Annotated[Union[LayerRect, LayerCircle, LayerPoly], Field(discriminator="shape")]


class FlagModel(_Item):
    """A catalogue flag by ``code``, or one drawn by hand: an outline, a field
    colour and layers painted over it. The canvas is 90 x 60 (a pennant is
    120 x 40)."""

    code: Optional[FlagCode] = None
    outline: Outline = "rect"
    field: Optional[Color] = None
    layers: "list[Layer]" = Field(default_factory=list, max_length=16)
    label: Optional[str] = Field(default=None, max_length=24)

    @model_validator(mode="after")
    def _one_way_or_the_other(self):
        if (self.code is None) == (self.field is None):
            raise ValueError("give a catalogue code or a field colour, not both or neither")
        return self


class FlagFigureModel(_Figure):
    kind: Literal["flag"]
    flags: "list[FlagModel]" = Field(min_length=1, max_length=4)


# -- knots -----------------------------------------------------------------

KnotId = Literal["bowline", "figure_eight", "reef", "clove_hitch"]
Role = Literal["standing", "working", "other", "post"]


class KnotStrand(_Item):
    """One piece of rope, drawn in the order given: a later strand passes over
    an earlier one."""

    points: "list[tuple[float, float]]" = Field(min_length=2, max_length=24)
    role: Role = "other"


class KnotFigureModel(_Figure):
    kind: Literal["knot"]
    id: Optional[KnotId] = None
    # Draw only the first ``step`` strands: the knot as it is tied.
    step: Optional[int] = Field(default=None, ge=1, le=12)
    strands: "list[KnotStrand]" = Field(default_factory=list, max_length=12)
    notes: "list[FigureNote]" = Field(default_factory=list, max_length=6)

    @model_validator(mode="after")
    def _knot_or_strands(self):
        if (self.id is None) == (not self.strands):
            raise ValueError("give a catalogue id or your own strands, not both or neither")
        return self


# -- parts of a boat -------------------------------------------------------

Part = Literal[
    "hull", "bow", "stern", "mast", "boom", "mainsail", "jib", "forestay", "shrouds",
    "rudder", "tiller", "centreboard", "vang", "mainsheet", "jibsheet", "halyard",
    "cunningham", "luff", "leech", "foot", "head", "tack", "clew",
]


class PartsFigureModel(_Figure):
    kind: Literal["parts"]
    base: Literal["dinghy"] = "dinghy"
    highlight: "list[Part]" = Field(default_factory=list, max_length=4)
    # Name every part, only the highlighted ones, or none (the question asks).
    names: Literal["all", "highlight", "none"] = "highlight"


# -- trim ------------------------------------------------------------------


class Telltale(_Item):
    height: float = Field(ge=0, le=100)
    side: Literal["windward", "leeward"]
    state: Literal["streaming", "lifting", "stalled"]


class TrimFigureModel(_Figure):
    kind: Literal["trim"]
    telltales: "list[Telltale]" = Field(min_length=1, max_length=8)


# -- buoys -----------------------------------------------------------------

BuoyType = Literal[
    "port", "starboard", "north", "east", "south", "west",
    "safe_water", "isolated_danger", "special",
]


class BuoyFigureModel(_Figure):
    kind: Literal["buoy"]
    types: "list[BuoyType]" = Field(min_length=1, max_length=4)


QuizFigureModel = Annotated[
    Union[
        TacticFigureModel, FlagFigureModel, KnotFigureModel,
        PartsFigureModel, TrimFigureModel, BuoyFigureModel,
    ],
    Field(discriminator="kind"),
]


def with_kind(figure: Any) -> Any:
    """A figure written before ``kind`` existed is a tactical plan."""
    if isinstance(figure, dict) and "kind" not in figure:
        return {**figure, "kind": "tactic"}
    return figure
