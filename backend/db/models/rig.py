"""Rig tuning tables: a boat's settings by wind band (``rig_sheets``) and their
photos. Class templates are copy, so they live in the frontend."""

import uuid
from datetime import date
from typing import Optional

from sqlalchemy import (
    JSON, Boolean, Date, ForeignKey, Integer, String, Text, UniqueConstraint, text,
)
from sqlalchemy.orm import Mapped, mapped_column

from ..base import Base, TimestampMixin, UUIDPKMixin


class RigSheetORM(UUIDPKMixin, TimestampMixin, Base):
    __tablename__ = "rig_sheets"

    boat_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("boats.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    # Set when the sheet records what was used in one outing.
    session_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("sessions.id", ondelete="SET NULL"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String, nullable=False)
    # {"bands": [{"from", "to"}], "rows": [{"name", "cells"}]}, shaped by the DTO.
    table: Mapped[dict] = mapped_column("table_data", JSON, nullable=False)
    base_band: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    sheet_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    # At most one per boat, kept by the repository.
    is_reference: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )


class RigSheetPhotoORM(UUIDPKMixin, Base):
    __tablename__ = "rig_sheet_photos"
    __table_args__ = (UniqueConstraint("sheet_id", "image_id"),)

    sheet_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("rig_sheets.id", ondelete="CASCADE"), nullable=False
    )
    image_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("images.id", ondelete="CASCADE"), nullable=False
    )
