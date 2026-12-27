"""Rig tuning sheets of a boat. Every member reads them and adds their own;
owners and admins edit all and pick the reference one. Never part of the
pub-readable boat payload."""

import uuid

from fastapi import APIRouter, HTTPException, Request

from ..auth import require_user, verify_csrf
from ..schemas import RigReferenceModel, RigSheetCreateModel, RigSheetUpdateModel
from ..services import media
from ._common import repos, user_summary

router = APIRouter(prefix="/api/boats/{boat_id}/rig-sheets", tags=["rig"])

MAX_PHOTOS = 3


def _member(request: Request, boat_id: uuid.UUID, *, write: bool = False):
    if write:
        verify_csrf(request)
    user = require_user(request)
    if repos.boats.get(boat_id) is None:
        raise HTTPException(404, "Boat not found")
    if not (user.is_superadmin or repos.boats.is_member(boat_id, user.id)):
        raise HTTPException(403, "Boat members only")
    return user


def _is_manager(user, boat_id: uuid.UUID) -> bool:
    return user.is_superadmin or repos.boats.is_member(
        boat_id, user.id, roles=["owner", "admin"])


def _editable_sheet(user, boat_id: uuid.UUID, sheet_id: uuid.UUID):
    sheet = repos.rig.get_sheet(boat_id, sheet_id)
    if sheet is None:
        raise HTTPException(404, "Sheet not found")
    if sheet.created_by != user.id and not _is_manager(user, boat_id):
        raise HTTPException(403, "Only its author or a boat owner/admin")
    return sheet


def _require_session(boat_id: uuid.UUID, session_id: uuid.UUID) -> None:
    session = repos.sessions.get(session_id)
    if session is None or session.boat_id != boat_id:
        raise HTTPException(404, "Session not found")


def _photos(sheet_id: uuid.UUID) -> "list[dict]":
    """Confirmed uploads only: one that never happened neither shows nor
    takes a slot."""
    images = (repos.media.get_image(i) for i in repos.rig.list_photo_ids(sheet_id))
    return [media.image_ref(i) for i in images if i is not None and i.status == "processed"]


def _activity_of(session_id: "uuid.UUID | None") -> "uuid.UUID | None":
    """A session page is addressed under its activity."""
    session = repos.sessions.get(session_id) if session_id else None
    return session.activity_id if session else None


def _payload(sheet, user, manager: bool) -> dict:
    return sheet.to_dict() | {
        "table": sheet.table,
        "activity_id": _activity_of(sheet.session_id),
        "author": user_summary(sheet.created_by) if sheet.created_by else None,
        "can_edit": manager or sheet.created_by == user.id,
        "photos": _photos(sheet.id),
    }


def _one(user, boat_id: uuid.UUID, sheet_id: uuid.UUID) -> dict:
    return _payload(repos.rig.get_sheet(boat_id, sheet_id), user, _is_manager(user, boat_id))


def _data(body) -> dict:
    """``by_alias`` keeps the table's bands as ``from``/``to``."""
    data = body.model_dump(exclude_unset=True, exclude={"table"})
    if body.table is not None:
        data["table"] = body.table.model_dump(by_alias=True)
    return data


@router.get("")
def list_sheets(boat_id: uuid.UUID, request: Request):
    user = _member(request, boat_id)
    manager = _is_manager(user, boat_id)
    return [_payload(s, user, manager) for s in repos.rig.list_sheets(boat_id)]


@router.post("")
def create_sheet(boat_id: uuid.UUID, body: RigSheetCreateModel, request: Request):
    user = _member(request, boat_id, write=True)
    if body.session_id is not None:
        _require_session(boat_id, body.session_id)
    sheet = repos.rig.create_sheet(boat_id, user.id, _data(body))
    return _one(user, boat_id, sheet.id)


@router.patch("/{sheet_id}")
def update_sheet(boat_id: uuid.UUID, sheet_id: uuid.UUID, body: RigSheetUpdateModel,
                 request: Request):
    user = _member(request, boat_id, write=True)
    _editable_sheet(user, boat_id, sheet_id)
    changes = _data(body)
    if changes.get("name", "") is None:
        raise HTTPException(422, "name cannot be empty")
    repos.rig.update_sheet(sheet_id, changes)
    return _one(user, boat_id, sheet_id)


@router.put("/{sheet_id}/reference")
def set_reference(boat_id: uuid.UUID, sheet_id: uuid.UUID, body: RigReferenceModel,
                  request: Request):
    user = _member(request, boat_id, write=True)
    if not _is_manager(user, boat_id):
        raise HTTPException(403, "Boat owner/admin required")
    if repos.rig.get_sheet(boat_id, sheet_id) is None:
        raise HTTPException(404, "Sheet not found")
    repos.rig.set_reference(boat_id, sheet_id, body.reference)
    return _one(user, boat_id, sheet_id)


@router.delete("/{sheet_id}")
def delete_sheet(boat_id: uuid.UUID, sheet_id: uuid.UUID, request: Request):
    user = _member(request, boat_id, write=True)
    _editable_sheet(user, boat_id, sheet_id)
    image_ids = repos.rig.list_photo_ids(sheet_id)
    repos.rig.delete_sheet(sheet_id)
    for image_id in image_ids:
        media.delete_image(image_id, user.id)
    return {"ok": True}


@router.post("/{sheet_id}/photos")
def create_photo(boat_id: uuid.UUID, sheet_id: uuid.UUID, request: Request):
    user = _member(request, boat_id, write=True)
    _editable_sheet(user, boat_id, sheet_id)
    if len(_photos(sheet_id)) >= MAX_PHOTOS:
        raise HTTPException(409, f"At most {MAX_PHOTOS} photos per sheet")
    payload = media.create_image_upload(user.id)
    repos.rig.add_photo(sheet_id, payload["image_id"])
    return payload


def _require_photo(sheet_id: uuid.UUID, image_id: uuid.UUID) -> None:
    if image_id not in repos.rig.list_photo_ids(sheet_id):
        raise HTTPException(404, "Photo not found")


@router.post("/{sheet_id}/photos/{image_id}/confirm")
def confirm_photo(boat_id: uuid.UUID, sheet_id: uuid.UUID, image_id: uuid.UUID,
                  request: Request):
    user = _member(request, boat_id, write=True)
    _editable_sheet(user, boat_id, sheet_id)
    _require_photo(sheet_id, image_id)
    if not media.confirm_image(image_id):
        raise HTTPException(409, "Image not uploaded yet")
    return {"ok": True}


@router.delete("/{sheet_id}/photos/{image_id}")
def delete_photo(boat_id: uuid.UUID, sheet_id: uuid.UUID, image_id: uuid.UUID,
                 request: Request):
    user = _member(request, boat_id, write=True)
    _editable_sheet(user, boat_id, sheet_id)
    _require_photo(sheet_id, image_id)
    repos.rig.remove_photo(sheet_id, image_id)
    media.delete_image(image_id, user.id)
    return {"ok": True}
