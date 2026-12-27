"""SQL repository of the rig tuning sheets and their photo links."""

import uuid
from typing import Optional

from sqlalchemy import delete, select, update

from ...db.models import RigSheetORM, RigSheetPhotoORM

_UPDATABLE_FIELDS = ("name", "table", "base_band", "note", "sheet_date")


class SqlRigRepo:
    def __init__(self, session_factory):
        self.Session = session_factory

    def list_sheets(self, boat_id: uuid.UUID) -> "list[RigSheetORM]":
        """The reference sheet first, then the newest."""
        with self.Session() as s:
            return list(s.scalars(
                select(RigSheetORM)
                .where(RigSheetORM.boat_id == boat_id)
                .order_by(RigSheetORM.is_reference.desc(), RigSheetORM.created_at.desc())
            ).all())

    def get_sheet(self, boat_id: uuid.UUID, sheet_id: uuid.UUID) -> Optional[RigSheetORM]:
        with self.Session() as s:
            return s.scalars(select(RigSheetORM).where(
                RigSheetORM.id == sheet_id, RigSheetORM.boat_id == boat_id
            )).first()

    def create_sheet(self, boat_id: uuid.UUID, created_by: uuid.UUID,
                     data: dict) -> RigSheetORM:
        with self.Session() as s:
            orm = RigSheetORM(boat_id=boat_id, created_by=created_by, **data)
            s.add(orm)
            s.commit()
            new_id = orm.id
        return self.get_sheet(boat_id, new_id)

    def update_sheet(self, sheet_id: uuid.UUID, changes: dict) -> None:
        with self.Session() as s:
            orm = s.get(RigSheetORM, sheet_id)
            for field in _UPDATABLE_FIELDS:
                if field in changes:
                    setattr(orm, field, changes[field])
            s.commit()

    def set_reference(self, boat_id: uuid.UUID, sheet_id: uuid.UUID, on: bool) -> None:
        with self.Session() as s:
            if on:
                s.execute(update(RigSheetORM).where(RigSheetORM.boat_id == boat_id)
                          .values(is_reference=False))
            s.execute(update(RigSheetORM).where(
                RigSheetORM.id == sheet_id, RigSheetORM.boat_id == boat_id
            ).values(is_reference=on))
            s.commit()

    def delete_sheet(self, sheet_id: uuid.UUID) -> None:
        with self.Session() as s:
            s.execute(delete(RigSheetPhotoORM).where(RigSheetPhotoORM.sheet_id == sheet_id))
            s.execute(delete(RigSheetORM).where(RigSheetORM.id == sheet_id))
            s.commit()

    def list_photo_ids(self, sheet_id: uuid.UUID) -> "list[uuid.UUID]":
        with self.Session() as s:
            return list(s.scalars(select(RigSheetPhotoORM.image_id)
                                  .where(RigSheetPhotoORM.sheet_id == sheet_id)).all())

    def add_photo(self, sheet_id: uuid.UUID, image_id: uuid.UUID) -> None:
        with self.Session() as s:
            s.add(RigSheetPhotoORM(sheet_id=sheet_id, image_id=image_id))
            s.commit()

    def remove_photo(self, sheet_id: uuid.UUID, image_id: uuid.UUID) -> None:
        with self.Session() as s:
            s.execute(delete(RigSheetPhotoORM).where(
                RigSheetPhotoORM.sheet_id == sheet_id, RigSheetPhotoORM.image_id == image_id
            ))
            s.commit()
