"""Request DTOs of the rig tuning sheets."""

import uuid
from datetime import date
from typing import Annotated, Optional

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from ..richtext import RichTextBasic

MAX_BANDS = 8
MAX_ROWS = 30

SheetName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Cell = Annotated[str, StringConstraints(max_length=40)]


class RigBandModel(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    start: int = Field(alias="from", ge=0, le=99)
    end: Optional[int] = Field(default=None, alias="to", ge=0, le=99)  # None = and above


class RigRowModel(BaseModel):
    name: Annotated[str, StringConstraints(max_length=60)]
    cells: list[Cell]


class RigTableModel(BaseModel):
    bands: list[RigBandModel] = Field(min_length=1, max_length=MAX_BANDS)
    rows: list[RigRowModel] = Field(min_length=1, max_length=MAX_ROWS)

    @model_validator(mode="after")
    def _cells_match_bands(self):
        if any(len(row.cells) != len(self.bands) for row in self.rows):
            raise ValueError("every row needs one cell per wind band")
        return self


class RigSheetCreateModel(BaseModel):
    session_id: Optional[uuid.UUID] = None
    name: SheetName
    table: RigTableModel
    base_band: Optional[int] = Field(default=None, ge=0, lt=MAX_BANDS)
    note: RichTextBasic = None
    sheet_date: Optional[date] = None


class RigSheetUpdateModel(BaseModel):
    name: Optional[SheetName] = None
    table: Optional[RigTableModel] = None
    base_band: Optional[int] = Field(default=None, ge=0, lt=MAX_BANDS)
    note: RichTextBasic = None
    sheet_date: Optional[date] = None


class RigReferenceModel(BaseModel):
    reference: bool
