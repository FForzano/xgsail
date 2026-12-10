"""Refresh-token rotation and reuse detection (``/api/auth/refresh``).

A rotated token must stay in its family and be revoked; presenting it again
means somebody else holds a copy, so the whole family has to die.

Database-free: ``backend.routers`` is pre-seeded as a bare package so
``auth`` imports without Postgres, and the token repo is a fake.
"""

import importlib
import sys
import types
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from fastapi import HTTPException, Response

from backend.auth.tokens import REFRESH_COOKIE, hash_refresh
from backend.schemas import RefreshModel


class FakeTokenRepo:
    def __init__(self):
        self.rows = []

    def create(self, *, prev_id=None, revoked_at=None, **fields):
        row = types.SimpleNamespace(
            id=uuid.uuid4(), prev_id=prev_id, revoked_at=revoked_at, **fields)
        self.rows.append(row)
        return row

    def get_by_hash(self, token_hash):
        return next((r for r in self.rows if r.token_hash == token_hash), None)

    def revoke(self, token_id, revoked_at):
        for r in self.rows:
            if r.id == token_id and r.revoked_at is None:
                r.revoked_at = revoked_at

    def revoke_family(self, family_id, revoked_at):
        for r in self.rows:
            if r.family_id == family_id and r.revoked_at is None:
                r.revoked_at = revoked_at


@pytest.fixture
def auth(monkeypatch):
    pkg = types.ModuleType("backend.routers")
    pkg.__path__ = [str(Path(__file__).resolve().parents[2] / "backend" / "routers")]
    monkeypatch.setitem(sys.modules, "backend.routers", pkg)
    for name in ("backend.routers._common", "backend.routers.auth"):
        monkeypatch.delitem(sys.modules, name, raising=False)
    monkeypatch.setattr("backend.repositories.get_repos", lambda: types.SimpleNamespace())
    monkeypatch.setenv("SAILFRAMES_JWT_SECRET", "test-secret-long-enough-for-hs256-signing")
    return importlib.import_module("backend.routers.auth")


@pytest.fixture
def tokens(auth, monkeypatch):
    repo = FakeTokenRepo()
    monkeypatch.setattr(auth, "repos", types.SimpleNamespace(auth_tokens=repo))
    return repo


def _login(auth, user_id):
    return auth._set_auth_cookies(Response(), user_id)


def _refresh(auth, body_token=None, cookie_token=None):
    cookies = {REFRESH_COOKIE: cookie_token} if cookie_token else {}
    body = RefreshModel(refresh_token=body_token) if body_token else None
    return auth.refresh(types.SimpleNamespace(cookies=cookies), Response(), body)


def _row(repo, raw):
    return repo.get_by_hash(hash_refresh(raw))


def test_each_login_starts_its_own_family(auth, tokens):
    user_id = uuid.uuid4()
    first, second = _login(auth, user_id), _login(auth, user_id)

    assert _row(tokens, first.refresh).family_id != _row(tokens, second.refresh).family_id
    assert _row(tokens, first.refresh).prev_id is None


@pytest.mark.parametrize("transport", ["body_token", "cookie_token"])
def test_rotation_stays_in_the_family_and_revokes_the_old_token(auth, tokens, transport):
    user_id = uuid.uuid4()
    issued = _login(auth, user_id)

    rotated = _refresh(auth, **{transport: issued.refresh})

    old, new = _row(tokens, issued.refresh), _row(tokens, rotated["refresh_token"])
    assert new.family_id == old.family_id
    assert new.prev_id == old.id
    assert new.user_id == user_id
    assert old.revoked_at is not None
    assert new.revoked_at is None


def test_reusing_a_rotated_token_revokes_the_whole_family(auth, tokens):
    issued = _login(auth, uuid.uuid4())
    other_device = _login(auth, uuid.uuid4())
    rotated = _refresh(auth, body_token=issued.refresh)

    with pytest.raises(HTTPException) as err:
        _refresh(auth, body_token=issued.refresh)

    assert err.value.status_code == 401
    assert _row(tokens, rotated["refresh_token"]).revoked_at is not None
    assert _row(tokens, other_device.refresh).revoked_at is None


def test_the_body_token_wins_over_a_stale_cookie(auth, tokens):
    issued = _login(auth, uuid.uuid4())
    rotated = _refresh(auth, body_token=issued.refresh)

    _refresh(auth, body_token=rotated["refresh_token"], cookie_token=issued.refresh)

    assert _row(tokens, rotated["refresh_token"]).revoked_at is not None
    assert len(tokens.rows) == 3


@pytest.mark.parametrize("presented", [None, "not-a-token", "expired"])
def test_a_token_that_cannot_be_rotated_mints_nothing(auth, tokens, presented):
    if presented == "expired":
        presented = _login(auth, uuid.uuid4()).refresh
        tokens.rows[0].expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    issued_before = len(tokens.rows)

    with pytest.raises(HTTPException) as err:
        _refresh(auth, body_token=presented)

    assert err.value.status_code == 401
    assert len(tokens.rows) == issued_before
