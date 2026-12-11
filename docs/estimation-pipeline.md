# Position, motion, and wind estimation

A guide to how this repo turns raw sensor/API data into the numbers shown in
session analysis (legs, maneuvers, VMG, polar), and how to plug in your own
estimation algorithms without touching the rest of the pipeline.

Three concepts, kept deliberately separate throughout:

1. **Acquisition** — getting a raw reading from somewhere (a GPS fix, a
   weather station, a weather model API). No decisions, no filtering.
2. **Processing** — turning acquired data into the canonical shape the rest
   of the pipeline expects. Still no "which is right" decisions.
3. **Estimation** — an algorithm that looks at (possibly several) raw
   readings and decides the value to actually use. This is the layer you
   plug into.

---

## 1. Position & motion

### Acquisition

Two independent producers, converging on the same on-disk shape
(`{t, lat, lon, speed_kn, course, fix, ...}`), written as `gps.json` /
`gps_10hz.json`:

- **GPX** (manual import) — `backend/services/gpx.py::parse_gpx()`.
- **Device CSV** (E1/S1 formats) — `workers/process_upload/handler.py::
  process_gps()`, using the shared `_e1_row_fields()`/`_s1_row_fields()`
  helpers for field extraction (format-specific corruption handling —
  bit-flip detection, lat/lon outlier filtering — stays inline in
  `process_gps`, since it's about *this* format's data quality, not about
  turning fields into a canonical shape).

Both paths register their `gps.json`/`gps_10hz.json` blobs in
`session_streams` (`sensor_type="gps"`) via the normal ingestion flow.

**Speed despiking — deliberately not in either producer.** The corruption
handling described above is *positional* and format-specific. A physically
impossible **speed** is neither, so it is rejected once, downstream of both
producers, in `handler.py::process_analyze_prefix`:
`processing/despike.py::despike_speed()` runs on the fetched `gps.json`
before `analyze_session`, and the cleaned blob is written back **only when
something was actually dropped**.

That placement is the point. `gps.json` has two independent writers in two
different deployables, so filtering in each would duplicate the physics across
the backend/worker boundary; and the frontend map and speed chart read the raw
`gps` stream blob rather than the analysis, so a filter confined to the
analysis path would leave the spike visible anyway. Filtering here covers
analysis, thumbnail and chart from one place — and makes `POST
/sessions/{id}/reanalyze` the repair tool for already-ingested sessions, with
no migration and no re-upload.

A sample must be a *local extremum* before any magnitude test applies: a
genuine acceleration is sustained, so it sits between its neighbours and is
never a candidate. Candidates are dropped when they breach a physical
acceleration gate (on **both** sides — a one-sided check would reject the first
sample of every real acceleration) or a Hampel median/MAD test. Flagged records
are **dropped whole**, never clamped (fabricated data) and never nulled (a null
speed reads as 0 downstream, so legs/maneuvers would believe the boat stopped).
If more than a small fraction of a track is flagged, nothing is dropped and a
warning is logged — the thresholds are then wrong for that data, and deleting a
slice of somebody's session is worse than an unfiltered stat.

Two known limits, both on the conservative side: consecutive bad samples are
not caught (they are each other's neighbour, so neither is an extremum), and
the first and last samples are never dropped — an edge spike is the reversible
track trim's job. Note also that `process_gps`'s 10 Hz → 1 Hz downsample keeps
the *fastest* sample of each second, which amplifies a bad reading into the
surviving 1 Hz sample; the despike runs after it, where such a spike is
isolated.

**Which track, when there's more than one.** A session can hold several `gps`
streams — an onboard tracker plus an Apple Watch per crew member, or simply two
crew members who each recorded the outing on their phone (see
`docs/device-protocol.md` §9.2c and §10). The pipeline runs against one
processed prefix, and that prefix is the session's resolved navigation upload:
`sessions.primary_nav_upload_id`, or the ranked fallback in
`backend/services/nav_source.py`. Anything that dispatches analysis
(`reanalyze`, `trim`, `wind/refresh`, or changing the track itself) goes
through that resolver. It used to pick the *most recently uploaded* upload,
which with a watch aboard could be the physiological one — a prefix with no
`gps.json` in it at all.

The fallback ranks hardware first (hull-mounted before wrist-worn), then **how
much of the session's window each track covers**, and only then how densely it
samples. Coverage comes from `session_streams.first_t`/`last_t`, so the
resolver's inputs are DB columns and no candidate series is read to decide. It
matters most in the two-phone case, where no hardware criterion separates the
candidates and the older point-count-first rule handed the session to whichever
device sampled faster — including one that stopped recording twenty minutes
early.

Only one track is ever analysed: the others are retained and selectable, not
stitched together. A recording that covers a genuinely different stretch of the
outing is a separate session, reachable via the detach endpoint in
`docs/device-protocol.md` §10.3.

### Estimation — the joint position/motion estimator

**File: `workers/process_upload/processing/track.py`.**

This is the pluggable seam. It takes the raw `gps.json` records and
produces **two distinct series** — position and motion — computed
*together*, not by two independently-callable steps:

```python
TrackEstimator = Callable[[list[dict]], tuple[list[dict], list[dict]]]
# position: list[{timestamp, lat, lon, fix_quality}]
# motion:   list[{timestamp, speed_kts, heading_deg}]
```

They're kept as two outputs (not fused into one blob) because they're
conceptually different quantities you may want to inspect or refine
separately — but computed in one pass because that's how a real joint
algorithm actually works (a Kalman filter fusing GPS fixes with heading/
speed into one state estimate can't cleanly split "estimate my position"
from "estimate my velocity" into two separate steps without losing the
coupling between them).

`track.merge(position, motion) -> list[GpsPoint]` recombines the two series
back into the `GpsPoint` shape every downstream stage already consumes
unchanged (maneuvers, legs, wind, VMG, polar). It pairs by index when both
series have the same length (true for any estimator built like today's
`parse_as_is`, which walks the same records once) — this matters because
real GPS data contains duplicate timestamps, and a timestamp-keyed dict
would silently collapse them onto one shared motion value. It only falls
back to an exact-timestamp lookup if the two series have different lengths.

### Persistence

`analyzer.py::analyze_session()` returns the two series inside its result
dict; `handler.py::process_analyze_prefix()` writes them as their own blob
artifacts (`estimated_position.json`, `estimated_motion.json`) next to
`gps.json`, and registers them in `session_streams` as
`sensor_type="estimated_position"` / `"estimated_motion"` — the same
mechanism any other sensor stream uses, just sourced from analysis instead
of raw ingestion. Not a new relational table: a session can have several
thousand points, matching `gps.json`'s own volume, and nothing today needs
point-level SQL queries across sessions.

---

## 2. Wind

Wind estimation spans two processes (backend + worker, separate Docker
images), so it's necessarily two seams, not one. Same distinction as above:
acquisition, then estimation.

The two processes deliberately share **one** small pure-Python package,
`libs/xgsail_windfusion` (blend math + source-reliability weighting),
installed into both images — because the per-session estimate (worker), the
grid refinement (backend), and the backend's own live snapshot (below) must
weigh sources identically or they'd disagree. Its `waypoint` module
(`fuse_waypoint`/`fuse_sources`/`prepare_sources`/`blend_direction`/
`station_groups`) fuses one `wind_cache.json` waypoint bundle at one instant
— the worker's `_fuse_bundle`/`tack_wind.blend_observations` and the
backend's `wind_lookup.live_snapshot` all call into it rather than each
re-implementing the blend. It's dependency-free (stdlib `math` only) so it
doesn't pull numpy into the otherwise numpy-free backend image. Both images
build from the repo root so the build can reach it (see `docker-compose.yml`
/ `scripts/build-images.sh`). Everything else stays unshared.

### Acquisition — two very different kinds of source

- **Real, fixed-position stations** (NOAA NDBC/METAR, a club's custom
  device) — `backend/db/models/wind.py::WindStationORM`/`WindObservationORM`.
  Each station has `keeps_local_history: bool` — if `True` (every provider
  today), the periodic fetch (`deploy/wind-scheduler.sh` →
  `POST /api/system/wind/fetch`) persists its readings, because these
  providers don't reliably keep their own history past a short public
  window. A future provider with full accessible history wouldn't need
  this.
- **Open-Meteo** — an algorithmic model API with **no fixed position** (you
  query any lat/lng) and **its own accessible history** (the archive
  endpoint covers any past date). Never persisted as a "station": there's
  nothing to cache, it's queried fresh whenever needed
  (`backend/services/wind_providers/open_meteo.py`).
  `wind_model_selection.fetch_all_candidates()` queries every candidate
  regional model (`MODEL_CANDIDATES` — finest-first, e.g. `icon_d2` for
  Europe) and returns **all** that cover the point — no picking happens
  here anymore. That decision moved to the worker (see below), which is
  the only place that also has the onboard sensor and the GPS track to
  weigh against the models.

### The determined estimate — two levels

**a) Per place/time, shared across sessions — `wind_estimates` grid.**

A spatiotemporal grid (cell size `WIND_GRID_CELL_DEG`, time bucket
`WIND_TIME_BUCKET_MIN`, both in `backend/services/wind_estimates.py`, no
"official" default yet — tune them empirically). Two sessions passing
through the same cell/bucket share (and can refine) the same row. Refining
is a pluggable strategy — `backend/services/wind_estimate_refinement.py`:

```python
WindEstimateRefiner = Callable[[Optional[dict], dict], dict]
# (existing_row_or_None, new_observation) -> new row to write
```

The shipped `weighted_merge` strategy blends the existing row with the new
observation as a reliability-weighted vector mean (same
`libs/xgsail_windfusion` weighting the per-session `weighted_fusion`
uses), accumulating provenance in `sources` and evidence in `confidence`.
The trivial `first_write_wins` (write once, never touch again) stays
registered as a baseline — see §3 for how to swap strategies.

**b) Per session — `session_analysis.true_wind`.**

**File: `workers/process_upload/processing/wind_estimation.py`.** This is
the main pluggable seam for wind — a strategy sees everything gathered for
the session's track and decides the `true_wind` series legs/polar/VMG
actually get computed against:

```python
WindEstimator = Callable[
    [list[GpsPoint], list[WindReading], Optional[list[ImuReading]], list[dict]],
    list[dict],
]
# raw_wind_bundle (4th arg) — one entry per track waypoint:
# {lat, lng, real_stations: [...], model_candidates: {model_name: [...]}, grid_estimates: [...],
#  track_observations: [...]}
```

`raw_wind_bundle` comes from `backend/services/ingestion.py::write_wind_cache()`
(written as `wind_cache.json`, the same file name as before the rewrite,
different — richer — contents), which calls
`backend/services/wind_lookup.py::gather_raw_wind()` per waypoint: up to
`MAX_REAL_STATIONS` (3) in-range real stations that actually have
observations for the window, every Open-Meteo candidate model, any
existing `wind_estimates` rows for that cell, and other sessions' nearby
tack/gybe observations (`track_observations` — see "Sharing across
sessions" below) — no selection, just acquisition, same principle as
above. `SqlWindRepo.find_within(lat, lng,
providers=..., max_km=50, limit=3)` returns the closest in-range stations
ascending by distance; `_real_station_observations` then drops any that have
no cached observations in `[start, end]`, which is deliberately the only
fallback logic — if the nearest station is offline for the window, the next
one is simply used instead, with no special-case branch for "nearest is
down." `bundle["real_stations"]` concatenates every kept station's rows into
one list, each row carrying its own `station_id`/`distance_km` so the worker
can regroup and weight them per station.

#### Trusting a third-party sensor

A real station outweighs every model in the fusion, so a station reporting
nonsense is more damaging than a station reporting nothing. Two guards sit
on that path, at two different levels.

**At the parser** (`wind_providers/_units.py`, applied by all three
adapters): a direction outside `[0, 360]` or a speed that is negative or
above `MAX_WIND_SPEED_KTS` becomes `None`. These feeds are text files on
someone else's web server, and a station is free to emit `-9999` / `999`
for a sensor it can't read; `float()` accepts those without complaint, so
without the range check a sentinel looks like a plausible reading. Each
field is validated independently — a dead vane must not invalidate a
working anemometer.

**At acquisition** (`services/wind_quality.py`, called from
`_real_station_observations`): a station whose readings are mechanically
faulty is dropped for that window, and the reason is logged. The three
faults it recognises all share one shape — *one channel repeats while the
other moves*, which weather cannot do:

| fault | signature |
|---|---|
| stuck vane | `twd_deg` identical while `tws_kts` varies |
| stuck anemometer | `tws_kts` identical and non-zero while `twd_deg` varies |
| frozen feed | `twd_deg`, `tws_kts` and `gust_kts` all identical, `tws_kts > 0` |

This is not hypothetical: it was written against a live station at Lido
delle Nazioni whose vane was frozen at 245.0° while its anemometer tracked
a neighbouring station's speed almost exactly. `cumulus_realtime` stamps
observations with the *fetch* instant (the file's own timestamp is
locale-ambiguous), so a station that has been unplugged for months still
looks perfectly live — the frozen-feed check is the only thing that
notices.

Every check requires a minimum row count *and* a minimum time span before
it fires, and the frozen-feed one requires far more of both
(`FROZEN_FEED_MIN_ROWS` / `FROZEN_FEED_MIN_SPAN_MINUTES`): a genuinely
steady wind reported at coarse resolution is indistinguishable from a
frozen one, and METAR/NDBC publish hourly with direction rounded to 10°, so
three identical hourly rows are normal weather. The thresholds are sized so
a 5-minute Cumulus feed crosses them within the hour while an hourly
provider would have to repeat itself for twelve. The bias is deliberate:
wrongly discarding a healthy station is the worse failure, so thin evidence
never produces a verdict.

The same predicates back `GET /wind/stations/health` (superadmin), which is
what the admin station table flags a station with. It answers the broader
question "why is this station not contributing?", whose causes are not only a
broken sensor: a station saved without coordinates is skipped by
`find_within`'s SQL filter and never reaches the fusion at all, and one whose
feed died keeps its old rows on file while going quiet. Nothing about that
verdict is persisted — it is evaluated on demand from the cached
observations, so a station that recovers stops being flagged by itself.

Two failure modes remain **undetectable from the data alone**, and no code
guards them:

- a station entered with the **wrong coordinates** — it gets full
  `real_station` weight at a place it isn't;
- a station whose **wind unit is misconfigured** (set to km/h while
  actually reporting m/s) — every reading is wrong by a constant factor and
  every one of them is individually plausible.

Both surface only by cross-comparison, which is what
`scripts/calibrate_wind_weights.py` does; `--ablate-stations` is the
quickest way to see whether a given station is helping or hurting.

The catalog is exposed to users too, in two halves that match the shape of
the data: real stations have a position, so they are pins on the explorer
map's "weather stations" layer (`components/map/StationsLayer.ts`), while the
Open-Meteo models have none — they are queried at any coordinate — so they
are listed on the info page instead, from the pub-readable `GET
/wind/sources`. That endpoint derives the model list from
`open_meteo.MODEL_CANDIDATES` rather than restating it, since that tuple is
already mirrored in the worker and in the calibration script and a
hand-maintained fourth copy in the frontend is the one that would rot.

The shipped `weighted_fusion` strategy, in order:

1. onboard sensor (`compute_true_wind_series` in `processing/wind.py`) —
   real measurement, tagged `"source": "sensor"`;
2. the raw bundle *blended* per waypoint (`_fuse_bundle`): every source —
   each real station (grouped by `station_id`, one weighted contribution
   per station rather than one per row), each Open-Meteo model, the grid
   estimate — is interpolated in time and combined with a
   reliability-weighted vector mean (`xgsail_windfusion.weighted_wind_mean`/
   `source_weight`), then interpolated onto the track
   (`true_wind_from_cached`) — tagged `"source": "fusion"`. Each row also
   carries `gust_kts` where a source behind it reported gusts: the row's
   fused `tws_kts` times the weighted mean *gust factor* (gust / mean wind,
   same weights as the mean, sources under 1 kn left out) of those sources,
   never below `tws_kts`, never extrapolated past the last gust reading. A
   factor rather than an absolute gust, so a gust-less nearby station that
   has all but silenced the models still sets the level of the gust, not
   just of the mean. The key is absent otherwise, and
   the session's "Vento" block falls back to the peak mean wind. When the GPS
   track is a genuine windward beat/run (`estimate_wind_axis_from_gps`), its
   tack axis additionally nudges the fused *direction* with a small weight,
   its 180° ambiguity resolved against the speed-bearing sources
   (`_nudge_with_gps_axis`).

Without an onboard sensor and without a single station/model/grid source
for the whole track, there is no fallback tier: `estimate()` returns `[]`,
and `analyze_session` reports `analysis_unavailable: "no_wind_data"` instead
of guessing a direction with no speed behind it (see "No wind at all"
below). `estimate_wind_axis_from_gps`/`_nudge_with_gps_axis` (a GPS-derived
wind *axis*, ambiguous by 180°) still exist and still only ever *nudge* an
existing fused series — they never stand as the wind on their own.

`_nudge_with_gps_axis` is blind to a realistic beat, though: at a ~90°
tacking angle the doubled headings cancel and the gate rejects it, so a
model/station direction off by tens of degrees went uncorrected and filed
one tack's legs as reaches (every upwind leg on one side). That gap is now
closed by **per-maneuver tack/gybe observations**
(`workers/process_upload/processing/tack_wind.py`), run after maneuver
detection in `analyzer.load_session_context`:

1. **Reading a bisector off each maneuver.** For a tack, the wind sits on
   the bisector of the steady headings just before and just after the turn
   (a boat sails a beat at about the same angle on both tacks); for a gybe
   it's that bisector + 180°. A candidate is hard-filtered on minimum
   speed, a plausible tack/gybe angle range, and steady-course windows long
   enough to trust, then scored into a `confidence` in `(0, 1]` — the
   product of heading steadiness (circular std in the two windows), how
   close this maneuver's angle is to the session's own median for its kind
   (an outlier bisector is almost always asymmetric — tacked onto a reach,
   a mark rounding, a mid-tack shift), a type prior (tacks are read more
   reliably than gybes — run angles vary far more than beat angles), and
   window length.
2. **Blending, direction only.** `blend_observations` pulls each modelled
   row (`fusion`/`cache` — never `sensor`, which is a measurement) toward
   the nearby observations as a weighted vector mean,
   using the same `xgsail_windfusion.source_weight` every other source goes
   through, under the `"gps_tack"` prior (`SOURCE_PRIORS["gps_tack"] =
   2.0`, above a station's own prior — it's weighed against a row's
   *summed* model weight). A tack observation's influence is deliberately
   local: `DISTANCE_DECAY_KM_BY_SOURCE["gps_tack"] = 2.0` km and
   `TIME_DECAY_SECONDS_BY_SOURCE["gps_tack"] = 900` s (weight 1/e at 15
   min, ~0.14 at 30 min) — a bisector describes the wind where the boat
   was, at that moment, not a weather system 15 km or half a day away.
   Only direction is touched; wind speed is untouched (a heading says
   nothing about it). `avg_twd` (the maneuver-detection axis) is the
   circular mean of the *blended* series, so classification and the leg
   split both see the corrected wind.

   Steps 1–2 are iterated to a fixed point
   (`analyzer._refine_wind_with_maneuvers`), because tack vs gybe vs course
   change is itself decided against the wind axis being corrected. Each pass
   re-classifies against the previous pass's blended wind and re-blends
   **from the model wind** (blending on top of a blend would count the same
   tacks twice), stopping once the mean direction moves less than
   `REFINE_CONVERGED_DEG` (2°) or after `MAX_REFINE_PASSES` (4). Detection is
   wind-agnostic, so a pass only relabels. When a pass sees no tack at all —
   a model ~50° off makes every tack of a beat look like a same-tack course
   change — `tack_wind.seed_observations` reads the course changes of a
   tacking angle as tacks, but only as a group of ≥3 whose bisectors agree
   within 10° (a beat's tacks all bisect to one direction; turns around
   marks scatter). Seeds only move the axis for the next pass and are never
   persisted or shared: if the classifier still recognises no tack, they are
   dropped and the model wind stands. This all runs in the worker, which is
   already asynchronous to the user (~2 s for a 2.5 h session).
3. **Sharing across sessions.** Every maneuver observation is stored per
   session (`wind_track_observations`, migration `0063`, applied by
   `backend/services/track_wind.py::apply_analysis_payload` from the
   worker's `track_wind_observations` payload key) and **replaced
   wholesale** on each re-analysis — never merged, unlike the
   `wind_estimates` grid. `wind_lookup.gather_raw_wind(..., session_id=)`
   folds nearby *other* sessions' observations into
   `wind_cache.json`'s `track_observations` (radius
   `TRACK_OBS_RADIUS_KM` = 3 km — the `gps_tack` weight's 2 km e-folding
   distance means an observation beyond that already weighs under 22%,
   window padded ±`TRACK_OBS_TIME_PAD` = 30 min, always excluding the
   session's own rows so it is never fed its own estimate back), stripped
   of any session/user/boat identifier. An already-processed session isn't
   stuck with what was on file when its cache was written: when a
   session's stored observation set materially changes (one added/removed,
   or an existing one's TWD moved more than 3°), `services/track_wind.py`
   marks every other analysed, non-sensor, wind-available session within
   the same radius and a ±30 min window as `wind_stale_at`
   (`services/wind_auto_refresh.py`). A debounced, rate-limited processor
   — kicked periodically by `wind-scheduler`, single-flighted and run
   strictly sequentially per process — then re-runs `refresh_wind_cache`
   for each, one generation only: a refresh triggered this way never
   marks further neighbours in turn. See the Gotchas entry in `CLAUDE.md`
   before changing any part of this.

The reliability weighting (per-source priors, spatial/temporal decay) lives
in the shared `libs/xgsail_windfusion` package, so the per-session blend
here and the grid refinement on the backend
(`wind_estimate_refinement.weighted_merge`) weigh sources identically. In
practice this makes the 50 km radius above an *admissibility* cutoff, not a
radius of real influence. A real station's weight is `10.0 * exp(-distance_km
/ 5km)` (`SOURCE_PRIORS["real_station"]` × `DISTANCE_DECAY_KM_BY_SOURCE`), and
on top of that a healthy measurement close to the point is not averaged with
the models at all: `measurement_dominance` scales every non-measurement
source (models, grid estimate) by `1 - dominance`, where dominance is 1 up to
`STATION_DOMINANCE_FULL_KM` (3 km) — the fused wind there *is* the station —
and fades with a smoothstep to 0 at `STATION_DOMINANCE_FADE_KM` (12 km), past
which the plain weighting applies unchanged. Only a station that actually
covers the instant counts (across its data gap the models are back), and a
stale live reading claims proportionally less (same `TIME_DECAY_SECONDS`
decay as its weight). Several nearby stations still average among
themselves. Silenced sources are dropped from `FusedWind.contributions`, so
the live badge doesn't list them. This is why the station-fault guards above
matter so much: near a station, a broken one is the whole answer.
`scripts/calibrate_wind_weights.py
--ablate-stations` re-scores the same leave-one-out sites with every
`real_station` contribution removed, to check empirically whether fusing in
neighbouring stations is actually earning its keep. The legacy pick-first
`sensor_cache`/`_flatten_bundle` strategy is still registered for A/B
comparison (`ACTIVE_STRATEGY`) — it takes only the single nearest station's
rows, never blending across stations, and shares the same "no sensor, no
source at all → `[]`" fallback as `weighted_fusion`.

### Closing the loop: sensor readings refine the grid

When `true_wind` came from a real sensor (source `"sensor"`),
`wind_estimation.refinements_from(gps, true_wind)` extracts
`{lat, lng, observed_at, twd_deg, tws_kts, source: "onboard_sensor"}` tuples
and the analysis payload carries them back to the backend as
`wind_refinements`. `routers/system.py::_apply_wind_refinements()` buckets
each into a grid cell and calls `wind_estimate_refinement.refine(...)`,
persisting the result via `repos.wind.upsert_estimate()`. This is the "a
boat with its own sensor passes through a point → refine our knowledge of
that point" loop — never triggered by cache or GPS-only estimates, since
those aren't measurements.

### No wind at all

When a session has neither an onboard sensor nor any real station, model or
grid source covering its track, `load_session_context` returns an empty
`true_wind`, and `analyze_session` short-circuits: `summary`/`session_stats`
are still computed (they need no wind), but `maneuvers`/`legs`/`polar`/
`vmg_series`/`true_wind` all come back empty and the payload carries
`analysis_unavailable: "no_wind_data"` (`analyzer._no_wind_analysis`). A
normal analysis explicitly sets the same key to `None`, because
`backend/services/session_analysis.py::apply_payload` writes it verbatim to
`session_analysis.unavailable_reason` (migration `0064`, checked against
`ANALYSIS_UNAVAILABLE_REASONS` in `backend/db/models/session.py`) on every
upsert — a session that gains wind coverage on reprocessing has the reason
cleared automatically, and `avg_polar_pct`/`max_polar_pct` are nulled
explicitly alongside it so a stale value doesn't survive next to an empty
analysis. A worker image predating the flag simply omits the key, which
`session_analysis.unavailable_reason()` reads as "available" rather than
failing the upsert. The frontend's `SessionAnalysis` component shows an
explanation in place of the missing charts, plus the existing "refresh
wind" action.

`routers/system.py::upsert_session_analysis` delegates the whole
worker-payload → DB fan-out (stats, polar points, maneuvers, legs, the
`session_analysis` JSON blob) to `session_analysis.apply_payload` — that
module, not the router, is now the single place a new worker-payload field
needs wiring on the way in.

### Persistence & display

- `session_analysis.true_wind` — this session's own determined wind series,
  written by `routers/system.py::upsert_session_analysis` (via
  `session_analysis.apply_payload`) from the worker's `wind_refinements`/
  `true_wind` payload.
- The session/activity map (`MapView`, via the `sessionWind` prop) prefers
  the closest-in-time point from `true_wind` over the WindCard/map live
  snapshot (`services/wind_lookup.live_snapshot`, `GET /api/wind/nearest`)
  whenever it's available. The live snapshot is unpersisted and evaluated
  at a single point/time rather than interpolated onto a track, but it is
  **not** a lesser or independent number: it fuses the same
  `gather_raw_wind` bundle through the same `xgsail_windfusion.
  fuse_waypoint`/`blend_direction` the per-session estimate uses, so the
  two never disagree about "the wind here". `gather_raw_wind` is queried
  over a `LIVE_SNAPSHOT_WINDOW` of ±3h around the requested instant (wide
  enough to bracket a real station's/model's reporting interval for
  interpolation). It differs from the per-track estimate in two ways a
  single live query needs and a full-track analysis doesn't: real stations
  may hold their last reading up to `LIVE_HOLD_LATEST` (2h, weight-decayed)
  past their own span rather than dropping out between reports, and the
  response adds `confidence` (total fused weight), `latest_observed_at`
  (the newest raw reading that actually contributed) and `sources[{type,
  name, weight_share}]` for the WindCard's source breakdown — while keeping
  the old flat fields (`twd_deg`/`tws_kts`/`gust_kts`/...) and
  `provider: "fusion"` so an older OTA bundle still parses the response.

### Distance lost in a tack or gybe

`processing/maneuver_loss.py` fills `session_maneuvers.distance_lost_m`. The
axis is the bisector of the settled courses before and after the turn, so no
wind source enters the number. Over a fixed 30 s window starting 3 s before the
detected turn, it integrates (settled rate − actual rate) of progress along that
axis, from speed and course; the settled rate averages the 10 s before the
window and its last 8 s, which largely cancels a puff or a lull. Negative means
ground gained. It stays NULL for course changes, and when the track has gaps
over 3 s, either side isn't on a settled course, the boat was barely moving, or
the two courses are under 20° or over 150° apart. A single value is very noisy
(on real dinghy tracks about one tack in five reads as a gain): compare medians
over at least five manoeuvres. Sessions analysed earlier get it when
reprocessed.

### Points of sail on legs

`straight_lines.segment_legs` cuts the track at every maneuver, then splits
each span between maneuvers into steady sub-legs: a greedy walk over the
heading (circular moving average over `SPLIT_SMOOTH_WINDOW` = 15 s, enough to
average out wave yaw) starts a new leg wherever it leaves the running circular
mean of the current one by more than `SPLIT_HEADING_DEG` (25°). Only then is
each piece held to `MIN_LEG_DURATION_SEC`/`MIN_LEG_POINTS` and to
`MAX_HEADING_STD_DEG` (15°), so a genuinely curvy piece is still dropped. The
split exists because bear-aways and round-ups slower than the maneuver
detector's turn-rate gate — routine downwind in waves — used to leave one
unsteady span that failed the std check as a whole, and long downwind
stretches vanished from the legs entirely. A steady span still comes back as
one leg.

Each leg is filed by its mean |TWA| into three
deliberately broad classes — `upwind` (< 70°, "Bolina"), `reach` (70–120°,
"Traverso"), `downwind` (> 120°, "Lasco/Poppa") — because the wind behind
them is an estimate, and a narrower split (close/broad reach, run) would
mostly measure that estimate's error. On top of the angle, a `reach` leg's
context comes from the **nearest wind-crossing maneuver on each side** —
a tack or gybe; course changes and the heading splits above are skipped,
since they don't say which way the boat is working:

- under `IN_BEAT_MAX_TWA_DEG` (95°) with a **tack on both sides** it gets
  `in_beat = true` (`session_legs.in_beat`): nobody tacks on a beam reach, so
  it is a loosely trimmed beat, or the wind is a few degrees off. It keeps its
  `reach` type (shown as "Traverso (in risalita)") but counts with the upwind
  legs in the port/starboard comparison.
- over `IN_RUN_MIN_TWA_DEG` (85°) with a **gybe on both sides** it gets
  `in_run = true` (`session_legs.in_run`): a traverso sailed between gybes
  belongs with the downwind legs.

With no crossing on one side (session start/end) neither flag is set, and
the two are mutually exclusive by construction. Legs analysed before revision
`0066` (`in_beat`) / `0067` (`in_run`) read `false` until their session is
reanalysed.

---

## 3. Building your own algorithm

Every seam follows the same pattern: a `STRATEGIES` dict, an
`ACTIVE_STRATEGY` constant you edit directly (no env var — this is a
research/experimentation knob, not a runtime config), and an `estimate()`/
`refine()` entrypoint that looks it up. Nothing else in the pipeline needs
to change.

### Position/motion algorithm

1. Open `workers/process_upload/processing/track.py`.
2. Write a function matching `TrackEstimator`:
   `(records: list[dict]) -> tuple[list[dict], list[dict]]`. Read whatever
   fields you need from `records` (same raw dicts `parse_as_is` reads —
   `lat`/`latitude`, `speed_kts`/`speed_kn`/`speed`, etc.); return
   `(position, motion)` with the contracts above.
   - If your algorithm can't guarantee `len(position) == len(motion)` (e.g.
     it resamples one series differently from the other), `merge()` falls
     back to an exact-timestamp match — make sure your timestamps are
     genuinely comparable in that case, or improve `merge()` itself to
     interpolate instead of exact-matching.
3. Register it: `STRATEGIES["my_algorithm"] = my_algorithm_fn`.
4. Set `ACTIVE_STRATEGY = "my_algorithm"`.
5. Rebuild the worker: `docker compose up --build -d process_upload`.
6. Test against an already-ingested session (no need to re-import):
   ```python
   # inside the backend container
   from backend.services import ingestion
   ingestion.dispatch_analysis(ingestion.bucket_name(), "processed/uploads/<upload_id>/")
   ```
   or use the "Re-run analysis" action already wired in the session detail
   page's options menu. Inspect `session_legs`/`session_maneuvers`/
   `polar_points`, or read `estimated_position.json`/`estimated_motion.json`
   directly from the session's processed prefix.

### Wind algorithm (per-session)

1. Open `workers/process_upload/processing/wind_estimation.py`.
2. Write a function matching `WindEstimator`:
   `(gps, wind, imu, raw_wind_bundle) -> list[dict]`. `raw_wind_bundle` is
   the full per-waypoint bundle (`real_stations`/`model_candidates`/
   `grid_estimates`) — use as much or as little of it as you want; you
   don't have to flatten to one series per waypoint the way the default
   does. Return the standard shape: `list[{timestamp, tws_kts, twa_deg,
   twd_deg, boat_speed_kts, heading_deg, source, ...}]`.
   - Tag `"source"` meaningfully — `refinements_from()` only feeds the grid
     from rows tagged `"sensor"` (a real measurement). If your algorithm
     ever produces a genuine measurement-grade result some other way, tag
     it `"sensor"` so it can refine the grid too; anything else should use
     a different tag so it isn't mistaken for ground truth.
3. Register + set `ACTIVE_STRATEGY`, same as above.
4. Rebuild: `docker compose up --build -d process_upload`.
5. Test the same way — re-dispatch analysis on an existing session, inspect
   `session_analysis.true_wind` (`GET /api/sessions/{id}/analysis`) and the
   resulting `polar_points`/legs.

### Wind model acquisition (which Open-Meteo models to fetch)

This is *not* the main algorithmic seam anymore, but if you want to widen
or narrow which regional models get fetched (and therefore what your wind
algorithm above has to choose from), edit `MODEL_CANDIDATES` in
`backend/services/wind_providers/open_meteo.py`. `wind_model_selection.
fetch_all_candidates()` itself has nothing to tune — it just queries every
candidate and returns whichever have data.

### Grid refinement algorithm

1. Open `backend/services/wind_estimate_refinement.py`.
2. Write a function matching `WindEstimateRefiner`:
   `(existing: Optional[dict], observation: dict) -> dict`. `existing` is
   the current row for that cell/bucket (`None` if there isn't one yet, via
   `repos.wind.get_estimate()`); `observation` carries whatever the caller
   passed (today: `{twd_deg, tws_kts, gust_kts, type, session_id,
   observed_at}` from `routers/system.py::_apply_wind_refinements`). Return
   the full row to write — `{twd_deg, tws_kts, gust_kts, confidence,
   sources}` — your function decides how to combine, weight, or ignore the
   new observation.
3. Register + set `ACTIVE_STRATEGY` in the same file.
4. Rebuild: `docker compose up --build -d backend`.
5. Test: this only fires when a session's `true_wind` came from a real
   onboard sensor (see above) — run analysis on such a session, then
   inspect `SELECT * FROM wind_estimates;` for the affected cell/bucket. You
   can also call `wind_estimate_refinement.refine(existing, observation)`
   directly in a Python shell with synthetic data to iterate faster without
   a full session round-trip.

### A note on grid parameters

`WIND_GRID_CELL_DEG`/`WIND_TIME_BUCKET_MIN`
(`backend/services/wind_estimates.py`) are plain constants — change them
directly. There's no migration involved (the table just stores whatever
`grid_lat`/`grid_lng`/`time_bucket` values `grid_cell()`/`time_bucket()`
produce), but changing the cell/bucket size after the grid already has data
means old rows won't line up with newly-computed cell keys — treat it like
any other "changed the shape of a cache" situation (fine in development,
plan for a backfill/reset in anything resembling production).
