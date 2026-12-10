"""Ingestion core shared by the device API, manual imports, and system
callbacks: find-or-create of activity/session for a boat+timeframe, raw-key
layout, and worker dispatch.

Key layout (docs/device-protocol.md + api-project.md):
- ``raw/uploads/{session_upload_id}/{filename}`` — device bundles and copied
  CSV imports; each object PUT fires the storage webhook.
- ``raw/imports/{import_id}/{original_filename}`` — manual import staging
  (ignored by the webhook; processing is dispatched by /complete).
- ``processed/uploads/{session_upload_id}/{sensor}.json`` — worker output,
  referenced by ``session_streams.data_ref``.
"""

import json
import logging
import os
import uuid
from datetime import datetime
from typing import NamedTuple, Optional

import requests

from ..repositories import get_repos
from ..storage import get_blob_store
from . import nav_source, wind_estimates, wind_lookup

logger = logging.getLogger(__name__)

SESSION_MERGE_GAP_MINUTES = 10
UPLOAD_URL_EXPIRY_S = 3600


def bucket_name() -> str:
    return os.environ.get("SAILFRAMES_BUCKET", "sailframes-fleet-data-prod")


def upload_raw_key(session_upload_id: uuid.UUID, filename: str) -> str:
    return f"raw/uploads/{session_upload_id}/{filename}"


def import_raw_key(import_id: uuid.UUID, original_filename: str) -> str:
    return f"raw/imports/{import_id}/{original_filename}"


def processed_prefix(session_upload_id: uuid.UUID) -> str:
    return f"processed/uploads/{session_upload_id}/"


def add_recorder_as_crew(repos, boat_id: uuid.UUID, session_id: uuid.UUID,
                         user_id: uuid.UUID) -> None:
    """Whoever recorded a session was aboard it, and crew is otherwise 100%
    manual — without this, uploading your own track would never actually put
    you on the crew list. Uses the boat member's ``default_sailing_role``
    when set; a non-member, or a member with no stated default, gets
    ``add_crew``'s own neutral default ("crew") — the closest thing to "no
    specific role" ``session_crew.sailing_role`` allows, since that column is
    NOT NULL. Safe to call on a reused session too: ``add_crew`` no-ops on an
    existing ``(session_id, user_id)`` pair instead of raising."""
    member = repos.boats.get_member(boat_id, user_id)
    role = member.default_sailing_role if member and member.default_sailing_role else "crew"
    repos.sessions.add_crew(session_id, user_id=user_id, sailing_role=role)


class SessionResolution(NamedTuple):
    """Which session an upload landed on, and whether it joined one that was
    already there for reasons the uploader never stated.

    ``merged`` is what makes the automatic merge visible: the manual-import
    path reports it back so the app can say "this was joined to X's outing"
    and offer to separate it again. It is True only for the implicit
    boat+window match — reusing the session of an activity the uploader
    explicitly picked is the documented one-session-per-boat-per-activity
    rule, not a surprise worth interrupting anyone over.
    """

    session: object
    merged: bool


def find_or_create_session(*, boat_id: uuid.UUID, started_at: datetime,
                           ended_at: Optional[datetime] = None,
                           activity_id: Optional[uuid.UUID] = None,
                           created_by: Optional[uuid.UUID] = None):
    """The one session per boat per activity/timeframe.

    Explicit ``activity_id``: reuse that activity's session for the boat (or
    create it). Otherwise match an existing session of the boat within the
    merge gap and extend its window, else create a private solo activity +
    session (docs/er-project.md, ``activities`` note).

    ``created_by``, when known, is seeded as the returned session's crew
    (``add_recorder_as_crew``) — including on a *reused* session, since a
    second device merging into the same window means a second person was
    genuinely aboard too.

    Returns the session. Callers that also need to know whether it was joined
    rather than created use ``resolve_session`` below.
    """
    return resolve_session(
        boat_id=boat_id, started_at=started_at, ended_at=ended_at,
        activity_id=activity_id, created_by=created_by,
    ).session


def resolve_session(*, boat_id: uuid.UUID, started_at: datetime,
                    ended_at: Optional[datetime] = None,
                    activity_id: Optional[uuid.UUID] = None,
                    created_by: Optional[uuid.UUID] = None) -> SessionResolution:
    """``find_or_create_session``, plus whether the session already existed."""
    repos = get_repos()
    merged = False
    if activity_id is not None:
        # Sessions extend their own window above — the parent activity's
        # window must widen right along with it, since replay/data endpoints
        # (GET /activities/{id}/data) filter GPS points by the *activity's*
        # started_at/ended_at, not each session's.
        repos.activities.extend_window(activity_id, started_at, ended_at)
        session = None
        for sess in repos.sessions.list(activity_id=activity_id, boat_id=boat_id):
            repos.sessions.extend_window(sess.id, started_at, ended_at)
            session = repos.sessions.get(sess.id)
            break
        if session is None:
            session = repos.sessions.create({
                "activity_id": activity_id, "boat_id": boat_id,
                "started_at": started_at, "ended_at": ended_at, "status": "pending",
            })
    else:
        sess = repos.sessions.find_for_boat_window(
            boat_id, started_at, ended_at, gap_minutes=SESSION_MERGE_GAP_MINUTES
        )
        if sess is not None:
            repos.sessions.extend_window(sess.id, started_at, ended_at)
            session = repos.sessions.get(sess.id)
            merged = True
        else:
            activity = repos.activities.create({
                "type": "solo", "visibility": "private", "created_by": created_by,
                "started_at": started_at, "ended_at": ended_at,
            })
            session = repos.sessions.create({
                "activity_id": activity.id, "boat_id": boat_id,
                "started_at": started_at, "ended_at": ended_at, "status": "pending",
            })

    if created_by is not None:
        add_recorder_as_crew(repos, boat_id, session.id, created_by)
    return SessionResolution(session, merged)


# --- worker dispatch ---------------------------------------------------------

def _worker_timeout() -> int:
    return int(os.environ.get("WORKER_TIMEOUT_SEC", "300"))


def dispatch_csv_key(bucket: str, key: str) -> None:
    """Send one S3-shaped record to the process_upload worker (Lambda RIE)."""
    url = os.environ.get("PROCESS_UPLOAD_URL")
    if not url:
        raise RuntimeError("PROCESS_UPLOAD_URL is not configured")
    record = {"s3": {"bucket": {"name": bucket}, "object": {"key": key}}}
    requests.post(url, json={"Records": [record]}, timeout=_worker_timeout())


def dispatch_analysis(bucket: str, prefix: str, trim_start: Optional[float] = None,
                      trim_end: Optional[float] = None) -> None:
    """Ask the worker to (re)build analysis.json for a processed prefix.

    ``trim_start``/``trim_end`` (unix-epoch seconds, from ``sessions.
    trim_start_time``/``trim_end_time`` — see ``routers/sessions.py::
    set_session_trim``) are forwarded only when set, so the worker slices the
    track to that window before analyzing (``workers/process_upload/
    analyzer.py::_slice_by_time``); omitting them (the common case, no trim)
    analyzes the full track exactly as before.

    Best-effort: streams are already registered by this point, and this is
    reachable directly from a user click (``POST /sessions/{id}/reanalyze``),
    so a worker/network hiccup must not bubble up as a 500 to that click."""
    url = os.environ.get("PROCESS_UPLOAD_URL")
    if not url:
        return
    analyze: dict = {"prefix": prefix}
    if trim_start is not None:
        analyze["trim_start"] = trim_start
    if trim_end is not None:
        analyze["trim_end"] = trim_end
    record = {"analyze": analyze, "bucket": bucket}
    try:
        requests.post(url, json={"Records": [record]}, timeout=_worker_timeout())
    except requests.RequestException:
        logger.warning("analysis dispatch failed for prefix %s", prefix, exc_info=True)


def activity_thumbnail_prefixes(activity_id: uuid.UUID) -> list:
    """Each sibling session's most recently processed upload prefix — the
    inputs to the worker's overlay composite (``dispatch_activity_thumbnail``).
    Shared by the automatic post-analysis trigger (``system.py``) and the
    manual "regenerate" action (``routers/activities.py``)."""
    repos = get_repos()
    prefixes = []
    for session in repos.sessions.list(activity_id=activity_id):
        uploads = repos.ingest.list_uploads(session_id=session.id)
        if not uploads:
            continue
        latest = max(uploads, key=lambda u: u.uploaded_at)
        prefixes.append(processed_prefix(latest.id))
    return prefixes


def dispatch_activity_thumbnail(bucket: str, activity_id: uuid.UUID, prefixes: list) -> None:
    """Ask the worker to (re)composite an activity's overlay thumbnail from
    every session's processed prefix (see ``upsert_session_analysis``, which
    calls this after each session's own analysis lands).

    Best-effort like ``dispatch_analysis``, but unlike that one this is also
    reachable directly from a request (the manual "regenerate" action in
    ``routers/activities.py``), so a worker/network hiccup must not bubble up
    as a 500 to that click — log it and move on, the user can retry."""
    url = os.environ.get("PROCESS_UPLOAD_URL")
    if not url:
        return
    record = {"activity_thumbnail": {"activity_id": str(activity_id), "prefixes": prefixes},
              "bucket": bucket}
    try:
        requests.post(url, json={"Records": [record]}, timeout=_worker_timeout())
    except requests.RequestException:
        logger.warning("activity thumbnail dispatch failed for %s", activity_id, exc_info=True)


def dispatch_maneuver_compute(bucket: str, prefix: str, maneuver_id: uuid.UUID,
                              maneuver_type: str, start_time: float, end_time: float) -> None:
    """Ask the worker to compute full stats/features for a manually-added
    maneuver (``POST /sessions/{id}/maneuvers``) — same dispatch-by-key
    shape as ``dispatch_analysis``, scoped to one time window instead of the
    whole session (see ``process_compute_maneuver`` in the worker).

    Best-effort like the other dispatchers here: on failure the maneuver
    row is left ``pending`` indefinitely (known limitation, see
    ``repositories/sql/session_repo.py::add_manual_maneuver``) rather than
    surfacing a 500 to the request that created it."""
    url = os.environ.get("PROCESS_UPLOAD_URL")
    if not url:
        return
    record = {
        "compute_maneuver": {
            "prefix": prefix, "maneuver_id": str(maneuver_id),
            "maneuver_type": maneuver_type, "start_time": start_time, "end_time": end_time,
        },
        "bucket": bucket,
    }
    try:
        requests.post(url, json={"Records": [record]}, timeout=_worker_timeout())
    except requests.RequestException:
        logger.warning("maneuver compute dispatch failed for %s", maneuver_id, exc_info=True)


WIND_WAYPOINTS_MAX = 6


def sample_wind_waypoints(points: "list[dict]", max_points: int = WIND_WAYPOINTS_MAX
                          ) -> "list[tuple[float, float]]":
    """Evenly-spaced ``(lat, lon)`` samples across a track (always including
    the first and last point), so a session that moves several km resolves
    to more than one wind station instead of just the start point — see
    ``write_wind_cache``."""
    if not points:
        return []
    if len(points) <= max_points:
        idxs = range(len(points))
    else:
        step = (len(points) - 1) / (max_points - 1)
        idxs = sorted({round(i * step) for i in range(max_points)})
    return [(points[i]["lat"], points[i]["lon"]) for i in idxs]


def _previous_wind_cache_by_cell(store, prefix: str) -> dict:
    """The prior ``wind_cache.json`` for this prefix, indexed by grid cell —
    the fallback source for ``write_wind_cache`` when a waypoint's fetch
    fails. ``{}`` if there's no previous cache (first write) or it's
    unreadable; either way there's simply nothing to fall back to."""
    try:
        old_payload = store.get_json(f"{prefix}wind_cache.json")
    except Exception:
        return {}
    if not isinstance(old_payload, list):
        return {}
    return {
        wind_estimates.grid_cell(e["lat"], e["lng"]): e
        for e in old_payload if "lat" in e and "lng" in e
    }


def write_wind_cache(prefix: str, waypoints: "list[tuple[float, float]]",
                     start: datetime, end: datetime, *, session_id: uuid.UUID) -> None:
    """Pre-fetch every raw wind source relevant to a session's track/time
    window, sampled at several points along the track (``waypoints`` — see
    ``sample_wind_waypoints``) rather than just the start, and drop it in
    the processed prefix as ``wind_cache.json``. No selection happens here
    — each entry bundles *every* raw source for that waypoint (real station,
    every Open-Meteo candidate model, any existing grid estimate — see
    ``wind_lookup.gather_raw_wind``); the worker's wind-estimation algorithm
    decides what to do with it (``workers/process_upload/processing/
    wind_estimation.py``).

    Waypoints landing in the same grid cell are deduped (they'd fetch
    identical raw data — see ``services/wind_estimates.grid_cell``).

    Best-effort per waypoint, merged against the previous cache on failure:
    if a waypoint's fetch raises (a provider errored — e.g. it trimmed the
    historical window we asked for), that cell falls back to whatever bundle
    it held in the *previous* ``wind_cache.json``, instead of dropping the
    cell entirely. This is deliberately scoped to actual failures, not to a
    fetch that succeeds but is legitimately empty (no station in range right
    now) — conflating the two would resurrect a station that's genuinely no
    longer there. No staleness flag is needed on the carried-over bundle:
    every observation inside it already carries its own ``observed_at``, so
    the worker's existing per-observation time decay (``source_weight``'s
    ``dt_seconds``) naturally discounts it as it ages, same as any other
    observation. The worker falls back to GPS-estimated wind only if a cell
    has neither a fresh nor a previous bundle.

    ``session_id`` is the session this cache belongs to, so its own
    maneuver-derived wind observations are left out of the neighbours'
    ``track_observations`` it bundles."""
    store = get_blob_store()
    previous_by_cell = _previous_wind_cache_by_cell(store, prefix)

    payload: list[dict] = []
    seen_cells: set = set()
    for lat, lng in waypoints:
        cell = wind_estimates.grid_cell(lat, lng)
        if cell in seen_cells:
            continue  # nearby waypoints share a cell — no need to fetch it twice
        seen_cells.add(cell)
        try:
            bundle = wind_lookup.gather_raw_wind(lat, lng, start, end, gps_points=waypoints,
                                                 session_id=session_id)
        except Exception:
            logger.warning("wind cache pre-fetch failed for waypoint (%s, %s) prefix %s",
                           lat, lng, prefix, exc_info=True)
            fallback = previous_by_cell.get(cell)
            if fallback is not None:
                logger.info("wind cache: keeping previous bundle for cell %s (prefix %s) "
                           "after fetch failure", cell, prefix)
                payload.append(fallback)
            continue
        payload.append({"lat": lat, "lng": lng, **bundle})
    if payload:
        try:
            # Plain json.dumps (not put_json — no UUID/datetime encoder like
            # FastAPI's) with default=str for the datetime fields inside the bundle.
            store.put_bytes(
                f"{prefix}wind_cache.json",
                json.dumps(payload, default=str).encode(),
                "application/json",
            )
        except Exception:
            logger.warning("wind cache write failed for prefix %s", prefix, exc_info=True)


# --- server-side ingest seam -------------------------------------------------
# Both helpers below let a caller that already has decoded track data or raw
# bytes in hand (rather than a client PUT to a presigned URL) feed the same
# processing pipeline that device uploads and manual imports use. Today the
# only caller is ``import_processing.complete_import`` (manual GPX/CSV
# import); the same seam is meant for a future server-side ingestion bridge
# (an on-phone HealthKit export, a pulled Garmin/Polar cloud file) so that
# work doesn't duplicate this registration logic — see docs/device-protocol.md
# §8 for the BLE-relay transport, which instead reuses the *device* upload
# endpoints directly rather than this seam.

def register_gps_stream(upload_id: uuid.UUID, session_id: uuid.UUID,
                        points: "list[dict]", started_at: datetime,
                        ended_at: Optional[datetime] = None, *,
                        background_tasks=None) -> str:
    """Register an already-parsed GPS points stream for ``upload_id``: write
    it to the processed prefix, upsert the ``session_stream`` row, mark the
    upload ``processed``, roll up the session status, and pre-fetch the wind
    cache. Mirrors the device/worker pipeline's end state without a worker
    round-trip, for callers that parse their own file format up front (GPX
    today; a wearable-cloud export tomorrow).

    Pass ``background_tasks`` (a FastAPI ``BackgroundTasks``) to also dispatch
    a best-effort ``analysis.json`` rebuild (see ``dispatch_analysis``);
    omit it in a context with no request to return early from.

    Returns the processed prefix (``processed/uploads/{upload_id}/``).
    """
    repos = get_repos()
    blob = get_blob_store()
    prefix = processed_prefix(upload_id)
    data_ref = f"{prefix}gps.json"
    blob.put_json(data_ref, points)
    repos.ingest.upsert_streams(upload_id, [{
        "sensor_type": "gps", "data_ref": data_ref,
        "sample_rate_hz": None, "row_count": len(points),
        # The caller derived these from the file's own first/last point, which
        # is exactly the span this series covers — see the worker's equivalent
        # in routers/system.py::ingest_complete.
        "first_t": started_at, "last_t": ended_at,
    }])
    repos.ingest.set_upload_status(upload_id, "processed")
    repos.sessions.rollup_status(session_id)
    try:
        waypoints = sample_wind_waypoints(points)
        write_wind_cache(prefix, waypoints, started_at, ended_at, session_id=session_id)
    except Exception:
        logger.warning("wind cache pre-fetch failed for upload %s", upload_id, exc_info=True)
    if background_tasks is not None:
        background_tasks.add_task(dispatch_analysis, bucket_name(), prefix)
    return prefix


def stage_raw_upload(upload_id: uuid.UUID, filename: str, data: bytes) -> str:
    """Copy already-obtained raw bytes into the standard device-upload object
    layout (``raw/uploads/{upload_id}/{filename}``) so the normal
    storage-event webhook → worker → callback pipeline picks it up, exactly
    as if a device (or its BLE relay, docs/device-protocol.md §8) had PUT
    them there directly. For bytes obtained server-side instead — a copied
    manual CSV import, or (future) a file pulled from a wearable's cloud API.

    Returns the target key.
    """
    target_key = upload_raw_key(upload_id, filename)
    get_blob_store().put_bytes(target_key, data)
    return target_key


def refresh_wind_cache(session_id: uuid.UUID) -> str:
    """Recompute ``wind_cache.json`` for a session's resolved navigation
    upload (``nav_source.resolve_nav_upload`` — NOT simply the most recently
    uploaded one: a phone + Apple Watch pair uploads the watch's
    physiological stream last, which has no ``gps.json`` at all, so picking
    by upload recency used to fail with "No GPS track to sample wind from"
    even though the boat/phone's track was right there), sampling waypoints
    from its already-stored ``gps.json`` — for a session ingested before the
    current wind-gathering logic landed, so it can pick up improvements
    without a full re-import. Re-dispatches analysis afterwards so
    VMG/polar/true-wind reflect the refreshed cache. Raises ``ValueError``
    (caller's job to turn into an HTTP error) if there's nothing to refresh
    from.

    Works for both manual GPX imports and device uploads: the worker
    normalizes every source to the same ``{lat, lon, ...}`` shape in
    ``gps.json`` (see ``workers/process_upload/analyzer.py::parse_gps``)."""
    repos = get_repos()
    session = repos.sessions.get(session_id)
    if session is None:
        raise ValueError("Session not found")
    upload = nav_source.resolve_nav_upload(session_id)
    if upload is None:
        raise ValueError("No processed data for this session")
    prefix = processed_prefix(upload.id)
    try:
        points = get_blob_store().get_json(f"{prefix}gps.json")
    except Exception:
        raise ValueError("No GPS track to sample wind from")
    if not points:
        raise ValueError("No GPS track to sample wind from")
    waypoints = sample_wind_waypoints(points)
    end = session.ended_at or session.started_at
    write_wind_cache(prefix, waypoints, session.started_at, end, session_id=session_id)
    dispatch_analysis(bucket_name(), prefix,
                      trim_start=session.trim_start_time, trim_end=session.trim_end_time)
    return prefix
