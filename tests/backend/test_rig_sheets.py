"""Rig tuning sheets: who may change what, the single reference sheet and the
table's shape. SQLite-backed like the other repository tests."""

import importlib
import sys
import types
import uuid
from pathlib import Path

import pytest
from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.db.base import Base
from backend.db.models import RigSheetORM, RigSheetPhotoORM
from backend.repositories.sql.rig_repo import SqlRigRepo
from backend.schemas import RigSheetCreateModel, RigSheetUpdateModel

TABLE = {"bands": [{"from": 0, "to": 6}, {"from": 6, "to": None}],
         "rows": [{"name": "Vang", "cells": ["1", "2"]}]}


@pytest.fixture
def repo():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine, tables=[RigSheetORM.__table__, RigSheetPhotoORM.__table__])
    return SqlRigRepo(sessionmaker(bind=engine, future=True))


@pytest.fixture
def rig(monkeypatch):
    """The router alone: ``backend.routers`` pre-seeded as a bare package, so no
    other router module (with its live clients) is imported."""
    pkg = types.ModuleType("backend.routers")
    pkg.__path__ = [str(Path(__file__).resolve().parents[2] / "backend" / "routers")]
    monkeypatch.setitem(sys.modules, "backend.routers", pkg)
    for name in ("_common", "rig"):
        monkeypatch.delitem(sys.modules, f"backend.routers.{name}", raising=False)
    monkeypatch.setattr("backend.repositories.get_repos", lambda: types.SimpleNamespace())
    return importlib.import_module("backend.routers.rig")


def _sheet(repo, boat_id, name="S", user_id=None):
    return repo.create_sheet(boat_id, user_id or uuid.uuid4(), {"name": name, "table": TABLE})


def test_only_one_reference_per_boat(repo):
    boat = uuid.uuid4()
    first, second = _sheet(repo, boat, "a"), _sheet(repo, boat, "b")
    repo.set_reference(boat, first.id, True)
    repo.set_reference(boat, second.id, True)
    assert [s.id for s in repo.list_sheets(boat) if s.is_reference] == [second.id]
    assert repo.list_sheets(boat)[0].id == second.id


def test_sheet_is_not_reachable_through_another_boat(repo):
    sheet = _sheet(repo, uuid.uuid4())
    assert repo.get_sheet(uuid.uuid4(), sheet.id) is None


@pytest.mark.parametrize("case", [
    (True, False, True), (False, True, True), (False, False, False),
], ids=["author", "manager", "other member"])
def test_edit_is_for_the_author_or_a_manager(rig, repo, monkeypatch, case):
    is_author, is_manager, allowed = case
    boat, author = uuid.uuid4(), uuid.uuid4()
    sheet = _sheet(repo, boat, user_id=author)
    user = type("U", (), {"id": author if is_author else uuid.uuid4()})()
    monkeypatch.setattr(rig, "repos", type("R", (), {"rig": repo})())
    monkeypatch.setattr(rig, "_is_manager", lambda *_: is_manager)
    if allowed:
        assert rig._editable_sheet(user, boat, sheet.id).id == sheet.id
    else:
        with pytest.raises(HTTPException) as error:
            rig._editable_sheet(user, boat, sheet.id)
        assert error.value.status_code == 403


@pytest.mark.parametrize("session_boat", ["same", "other", None],
                         ids=["own boat", "another boat", "missing"])
def test_a_sheet_links_only_to_an_outing_of_its_boat(rig, monkeypatch, session_boat):
    boat = uuid.uuid4()
    session = None if session_boat is None else types.SimpleNamespace(
        boat_id=boat if session_boat == "same" else uuid.uuid4())
    monkeypatch.setattr(rig, "repos", types.SimpleNamespace(
        sessions=types.SimpleNamespace(get=lambda _: session)))
    if session_boat == "same":
        rig._require_session(boat, uuid.uuid4())
    else:
        with pytest.raises(HTTPException) as error:
            rig._require_session(boat, uuid.uuid4())
        assert error.value.status_code == 404


def test_every_row_needs_one_cell_per_band():
    with pytest.raises(ValidationError):
        RigSheetCreateModel(name="x", table={
            "bands": TABLE["bands"], "rows": [{"name": "Vang", "cells": ["1"]}]})


def test_stored_bands_keep_their_wire_names(rig):
    body = RigSheetCreateModel(name="x", table=TABLE)
    assert rig._data(body)["table"] == TABLE
    assert "table" not in rig._data(RigSheetUpdateModel(name="y"))


def test_note_is_sanitized():
    body = RigSheetCreateModel(name="x", table=TABLE, note="<p>ok</p><script>x()</script>")
    assert "script" not in body.note


def test_an_unconfirmed_upload_is_not_a_photo(rig, repo, monkeypatch):
    """Regression: a failed PUT showed as a broken photo and used up a slot."""
    sheet = _sheet(repo, uuid.uuid4())
    done, failed = uuid.uuid4(), uuid.uuid4()
    repo.add_photo(sheet.id, done)
    repo.add_photo(sheet.id, failed)
    images = {done: "processed", failed: "uploaded"}
    media_repo = types.SimpleNamespace(
        get_image=lambda i: types.SimpleNamespace(id=i, status=images[i]))
    monkeypatch.setattr(rig, "repos", types.SimpleNamespace(rig=repo, media=media_repo))
    monkeypatch.setattr(rig.media, "image_ref", lambda image: {"image_id": image.id})
    assert rig._photos(sheet.id) == [{"image_id": done}]
