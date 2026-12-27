"""HTTP controller layer for SailFrames.

One module per resource, each exposing an ``APIRouter`` as ``router``. ``main``
imports ``ALL_ROUTERS`` and includes them on the app; shared HTTP helpers live
in ``_common``.

Principals per router (docs/api-project.md): cookie users (most), DeviceKey
hardware (``device_api``), hook-token system callers (``system`` + the
``ingest`` webhook), plus the token-signed upload proxy (``uploads``) and the
blob download proxy (``download``).
"""

from . import (
    app_config,
    auth,
    legal,
    users,
    rbac,
    admin,
    boats,
    clubs,
    groups,
    posts,
    note_templates,
    devices,
    device_api,
    integrations,
    activities,
    sessions,
    live_recordings,
    imports,
    regattas,
    racedays,
    races,
    polars,
    quiz,
    rig,
    wind,
    osm_poi,
    system,
    ingest,
    uploads,
    download,
    video,
)

ALL_ROUTERS = [
    # App config (public min-version check + superadmin edit)
    app_config.router,
    # Public legal-document metadata (versions/effective dates)
    legal.router,
    # Accounts & authorization
    auth.router,
    users.router,
    rbac.router,
    # Operator diagnostics (superadmin, read-only, audited)
    admin.router,
    # Resources
    boats.router,
    clubs.router,
    groups.router,
    posts.router,
    note_templates.router,
    devices.router,
    integrations.router,
    activities.router,
    sessions.router,
    live_recordings.router,
    polars.router,
    quiz.router,
    rig.router,
    # Race structure
    regattas.router,
    racedays.router,
    races.router,
    # Ingestion (device API, manual imports, storage plumbing)
    device_api.router,
    imports.router,
    ingest.router,
    uploads.router,
    download.router,
    # Wind & external data
    wind.router,
    osm_poi.router,
    # System callbacks (workers, scheduler)
    system.router,
    # Media playback (HLS passthrough)
    video.router,
]

__all__ = ["ALL_ROUTERS"]
