"""User representations shared by routers and services."""

from ..repositories import get_repos
from . import media


def user_summary(user_id) -> dict | None:
    """Minimal public user shape embedded in member/crew rows (boats, clubs,
    groups) so rosters can render names (+ profile photo) without extra
    requests."""
    u = get_repos().users.get_by_id(user_id)
    if u is None:
        return None
    return {"id": u.id, "first_name": u.first_name, "last_name": u.last_name,
            "email": u.email, "profile_image": media.image_payload(u.profile_image_id)}
