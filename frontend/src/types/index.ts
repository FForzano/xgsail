// Wire types for the SailFrames REST API. Responses come from the backend's
// generic `ORM.to_dict()`, so these mirror the DB models in docs/er-project.md
// (UUIDs and timestamps are strings on the wire). Only fields the UI touches
// are typed — extra fields simply pass through.

export type UUID = string;

// --- media -------------------------------------------------------------------

/** Parent-mediated media read shape (`image_payload`/`file_payload`). */
export interface ImageRef {
  image_id: UUID;
  url: string;
}
export interface FileRef {
  file_id: UUID;
  url: string;
}
/** Presign response: PUT bytes to `upload_url`, then confirm on the parent. */
export interface ImageUploadTicket {
  image_id: UUID;
  upload_url: string;
}
export interface FileUploadTicket {
  file_id: UUID;
  upload_url: string;
}

// --- users / auth --------------------------------------------------------------

export interface User {
  id: UUID;
  email: string;
  first_name: string | null;
  last_name: string | null;
  dob: string | null;
  // Optional and self-reported; the only consumer is the heart-rate zone
  // derivation on a session's health card (backend/services/hr_zones.py).
  // Private to the user — other people only ever see the derived zone bounds.
  resting_hr_bpm: number | null;
  max_hr_bpm: number | null;
  is_active: boolean;
  is_superadmin: boolean;
  status: string;
  profile_image_id: UUID | null;
  unit_system: "nautical" | "metric";
  created_at?: string;
}

// The public projection embedded in crew/member rows — deliberately without
// dob or the heart-rate fields (see routers/_common.py::user_summary).
export interface UserSummary {
  id: UUID;
  first_name: string | null;
  last_name: string | null;
  email: string;
  profile_image: ImageRef | null;
}

// GET /users/search row: a UserSummary minus email (not shown/sent for this
// endpoint — see backend/routers/users.py::search_users) plus the ranking
// cue (shared club/group/boat with the caller) used to sort them first.
export interface UserSearchResult extends Omit<UserSummary, "email"> {
  shared: boolean;
}

/** Per-document acceptance status in the capabilities payload. */
export interface LegalDocStatus {
  acceptedVersion: string | null;
  currentVersion: string;
  needsAcceptance: boolean;
}

export interface LegalCapabilities {
  terms: LegalDocStatus;
  privacy: LegalDocStatus;
  /** True when either document needs (re-)acceptance — drives the gate. */
  needsAcceptance: boolean;
}

/** Public metadata from GET /api/legal (versions + effective dates). */
export interface LegalMetadata {
  terms: { version: string; effective_date: string };
  privacy: { version: string; effective_date: string };
}

/** "Buy Me a Coffee" reminder-banner eligibility, tracked server-side so the
 * cadence is consistent across devices — see backend/support.py. */
export interface SupportCapabilities {
  shouldShow: boolean;
  donated: boolean;
}

/** Guided-tour progress, tracked server-side so a tour already seen on one
 * device doesn't repeat on another — see backend/onboarding.py. An
 * open-ended set of tour IDs (frontend/src/onboarding/tours.ts), not a
 * fixed list, so new tours don't need a backend change. */
export interface OnboardingCapabilities {
  seenTours: string[];
}

export interface Capabilities {
  user: User;
  roles: Array<{ role: string; scope_club_id: UUID | null }>;
  permissions: {
    global: string[];
    byClub: Record<string, string[]>;
  };
  memberships: {
    clubsOwned: UUID[];
    clubsMember: UUID[];
    groups: UUID[];
    boatsOwner: UUID[];
    boatsAdmin: UUID[];
  };
  legal: LegalCapabilities;
  support: SupportCapabilities;
  onboarding: OnboardingCapabilities;
}

export type MembershipStatus = "invited" | "requested" | "active";

export interface MyMemberships {
  clubs: Array<{ club_id: UUID; name: string; status: MembershipStatus; created_at: string }>;
  groups: Array<{
    group_id: UUID;
    name: string;
    role: GroupRole;
    status: MembershipStatus;
    created_at: string;
  }>;
}

// --- boats ----------------------------------------------------------------------

export type HullType = "monohull" | "multihull";
// Mirrors the RYA Portsmouth Yardstick list's "Rig" (S/U) and "Spinnaker"
// (0/A/C) columns.
export type RigType = "sloop" | "una";
export type SpinnakerType = "none" | "asymmetric" | "symmetric";

export interface BoatClass {
  id: UUID;
  name: string;
  description: string | null;
  loa_m: number | null;
  beam_m: number | null;
  sail_area_sqm: number | null;
  crew_size: number | null;
  hull_type: HullType | null;
  rig_type: RigType | null;
  spinnaker_type: SpinnakerType | null;
  py_rating: number | null;
  rya_class_id: number | null;
  /** Class drawing on the replay map (components/race/boatSilhouettes.ts);
   * null, or an id the frontend doesn't know, draws the `hull_type` generic. */
  silhouette: string | null;
  logo: ImageRef | null;
}

export type BoatRole = "owner" | "admin" | "visitor";

export interface BoatMember {
  user_id: UUID;
  role: BoatRole;
  default_sailing_role: string | null;
  user?: UserSummary | null;
}

export interface Boat {
  id: UUID;
  name: string;
  boat_class_id: UUID | null;
  sail_number: string | null;
  loa_m: number | null;
  club_id: UUID | null;
  members?: BoatMember[];
  photos: Array<ImageRef | null>;
  cert?: FileRef | null;
  mbsa?: FileRef | null;
  is_guest: boolean;
  guest_created_by: UUID | null;
}

/** A boat found by the claimable-boat search — GET /boats/claimable. Not a
 * full `Boat`: only what the claim-flow picker needs to show a result. */
export interface ClaimableBoat {
  id: UUID;
  name: string;
  sail_number: string | null;
  boat_class: string | null;
  session_count: number;
  created_by: UserSummary | null;
}

// A guest boat that looks like one the viewer already owns, matched on
// (boat class, sail number) — the pair the fleet treats as unique. Computed on
// demand by GET /boats/claim-suggestions; nothing is stored or notified.
export interface ClaimSuggestion {
  guest_boat: ClaimableBoat;
  matches_boat: { id: UUID; name: string };
}

// An OpenStreetMap element that is probably this club, ranked most-likely
// first — computed on demand by GET /clubs/{id}/osm-suggestions; nothing is
// stored or notified. `name` may be null (an unnamed OSM element);
// `name_match` is a hint that the club's own name and the OSM name looked
// like the same place, not a guarantee.
export interface ClubOsmSuggestion {
  osm_ref: string;
  name: string | null;
  kind: string;
  lat: number;
  lng: number;
  distance_m: number;
  name_match: boolean;
}

// A candidate OSM sailing-school element for a club — computed on demand by
// GET /clubs/{id}/school-suggestion; nothing is stored or notified.
// `source === "linked"` means the club's own OSM element already carries
// `amenity=sailing_school` (certain — `distance_m` is null, the element *is*
// the club); `source === "nearby"` is a proximity heuristic to confirm, not
// a fact, and only ever has candidates with a `distance_m`.
export interface ClubSchoolSuggestion {
  source: "linked" | "nearby" | null;
  candidates: {
    osm_ref: string;
    name: string | null;
    kind: string;
    distance_m: number | null;
  }[];
}

export type BoatClaimStatus = "pending" | "approved" | "rejected";

export interface BoatClaim {
  id: UUID;
  created_at: string;
  boat_id: UUID;
  user_id: UUID;
  target_boat_id: UUID | null;
  status: BoatClaimStatus;
  resolved_at: string | null;
  resolved_by: UUID | null;
  /** Attached by GET /boats/{id}/claims (owner/admin view). */
  user?: UserSummary | null;
  /** Attached by GET /boats/claims/mine (the claimant's own view). */
  boat?: { id: UUID; name: string; sail_number: string | null; is_guest: boolean } | null;
}

/** Free-text rig-tuning entry in a boat's setup notebook (title + body +
 * explicit ordering) — see BoatNotebookPage. */
export interface BoatNote {
  id: UUID;
  boat_id: UUID;
  title: string;
  body: string;
  position: number;
  created_at: string;
  updated_at: string;
}

/** Read-only crew note written on an individual session, surfaced on the
 * boat's notebook page as the "logbook" — see BoatNotebookPage. */
export interface BoatSessionNote {
  session_id: UUID;
  activity_id: UUID;
  started_at: string | null;
  notes: string;
  notes_shared: boolean;
}

// --- clubs / groups ---------------------------------------------------------------

export interface Club {
  id: UUID;
  name: string;
  description: string | null;
  address_line_1: string | null;
  address_line_2: string | null;
  city: string | null;
  state_province: string | null;
  postal_code: string | null;
  country: string | null;
  /** Where the club sits on the map — optional, set from the club edit form's
   * location picker (see components/map/LocationPicker). */
  lat: number | null;
  lng: number | null;
  website: string | null;
  contact_email: string | null;
  founded_year: number | null;
  is_active: boolean;
  logo: ImageRef | null;
  /** `"{osm_type}/{osm_id}"` of the OpenStreetMap element this club is, if
   * linked — the same string `NauticalPoi.id` computes, so matching is a
   * plain equality (see components/map/useNauticalLayers.ts). */
  osm_ref: string | null;
  /** Authoritative "this club runs a sailing school" flag, independent of
   * OSM — set from the club edit form. */
  has_sailing_school: boolean;
  /** `"{osm_type}/{osm_id}"` of the OSM element that is this club's school,
   * a *different* element from `osm_ref` — nullable, and only meaningful
   * when `has_sailing_school` is true (server-enforced, see
   * GET /clubs/{id}/school-suggestion). */
  school_osm_ref: string | null;
  // Embedded unconditionally by the backend (`ClubORM.__wire_children__`) —
  // raw membership rows (no joined `user`), enough to compute a member count
  // without a separate request to the permission-gated `/members` endpoint.
  members?: ClubMember[];
}

export interface ClubMember {
  user_id: UUID;
  status: MembershipStatus | "deleted";
  created_at: string;
  user?: UserSummary | null;
}

export type GroupRole = "owner" | "admin" | "member";

export interface GroupMember {
  user_id: UUID;
  role: GroupRole;
  status: MembershipStatus;
  created_at: string;
  user?: UserSummary | null;
}

export interface Group {
  id: UUID;
  name: string;
  description: string | null;
  visibility: "public" | "private";
  created_by: UUID | null;
  members?: GroupMember[];
  profile_image: ImageRef | null;
}

export type PostOwnerType = "club" | "group";

export type PostEventKind = "activity" | "regatta";

export interface PostEventRef {
  kind: PostEventKind;
  id: UUID;
  title: string | null;
  type?: string;
  date: string | null;
  description: string | null;
  image: ImageRef | null;
}

export interface Post {
  id: UUID;
  owner_type: PostOwnerType;
  owner_id: UUID;
  author_id: UUID | null;
  author: UserSummary | null;
  body: string;
  images: ImageRef[];
  created_at: string;
  updated_at: string | null;
  activity_id: UUID | null;
  regatta_id: UUID | null;
  event: PostEventRef | null;
}

// --- devices -----------------------------------------------------------------------

export interface DeviceType {
  id: UUID;
  name: string;
  category: string;
  parser_key: string;
  default_sensors: string[] | null;
}

export type DeviceStatus = "unclaimed" | "claimed" | "revoked";

export interface Device {
  id: UUID;
  device_type_id: UUID;
  external_id: string | null;
  owner_user_id: UUID | null;
  owner_boat_id: UUID | null;
  owner_club_id: UUID | null;
  nickname: string | null;
  status: DeviceStatus;
  claim_code_expires_at: string | null;
  claimed_at: string | null;
  registered_at: string;
}

export interface ClaimTicket {
  device_id: UUID;
  claim_code: string;
  expires_at: string;
}

/** Health snapshot the device pushes (free-form; common fields typed). */
export interface DeviceHealth {
  battery_pct?: number;
  battery_v?: number;
  firmware_version?: string;
  uptime_s?: number;
  reported_at?: string;
  [k: string]: unknown;
}

// --- activities / sessions -----------------------------------------------------------

export type ActivityType = "race" | "training" | "solo";
export type Visibility = "public" | "club" | "group" | "private";

export type ActivityStatus = "planned" | "completed";

export interface Activity {
  id: UUID;
  name: string | null;
  type: ActivityType;
  status: ActivityStatus;
  description: string | null;
  visibility: Visibility;
  club_id: UUID | null;
  group_id: UUID | null;
  race_id: UUID | null;
  created_by: UUID | null;
  started_at: string | null;
  ended_at: string | null;
  thumbnail: ImageRef | null;
  // First photo across this activity's sessions, and the total count — the
  // diary card's cover. `thumbnail` stays the worker-rendered track overlay.
  cover_photo: ImageRef | null;
  photo_count: number;
  // The viewer's own outing in this activity (the sessions they were aboard),
  // served only on the personal diary feed (`GET /activities?mine=true`):
  // absent elsewhere, null when the viewer wasn't aboard any session.
  summary?: ActivityOutingSummary | null;
}

export interface ActivityOutingSummary {
  distance_m: number | null;
  duration_s: number | null;
  max_speed_kts: number | null;
  session_count: number;
  /** Who else was aboard (never the viewer), capped server-side. */
  crew: Array<{ id: UUID; first_name: string | null; last_name: string | null; profile_image: ImageRef | null }>;
}

// Fixed set enforced by a DB check constraint (backend/db/models/activity.py
// MARK_ROLES) — mirrored in frontend/src/utils/markRoles.ts for the dropdown.
export type MarkRole =
  | "pin"
  | "rc"
  | "windward"
  | "leeward"
  | "gate_port"
  | "gate_stbd"
  | "offset"
  | "drill"
  | "finish_pin"
  | "finish_rc";

export interface Mark {
  id: UUID;
  activity_id: UUID;
  mark_role: MarkRole;
  lat: number;
  lng: number;
  set_at: string | null;
}

export type SessionStatus = "pending" | "processing" | "processed" | "failed";

export interface Session {
  id: UUID;
  activity_id: UUID;
  boat_id: UUID;
  started_at: string | null;
  ended_at: string | null;
  status: SessionStatus;
  thumbnail: ImageRef | null;
  // The session's own first photo (and how many there are) — carried on every
  // session payload so a list/card can lead with a real picture instead of the
  // track render, without a second request per row.
  cover_photo: ImageRef | null;
  photo_count: number;
  // Reversible track-trim bounds (unix-epoch seconds) — null means no trim,
  // the full track is analyzed. See sessionsService.setTrim.
  trim_start_time: number | null;
  trim_end_time: number | null;
  // Crew's free-text log (boat setup, waves, wind, trim, what to try next
  // time) — omitted entirely by the API when the current user isn't allowed
  // to see it (crew/boat manager, or notes_shared and otherwise session-
  // visible). See sessionsService.updateNotes.
  notes?: string | null;
  notes_shared?: boolean;
  // Whether the viewer is in this session's crew. Boat membership alone also
  // grants read access (auth/permissions.py::session_visible_to), so a boat's
  // owner sees outings they were not on — this is what lets the UI say so
  // instead of presenting them as the viewer's own. False when logged out.
  was_aboard: boolean;
}

export interface SessionStream {
  sensor_type: string; // gps | imu | wind | pressure | heart_rate | energy | hrv | respiration…
  sample_rate_hz: number | null;
  row_count: number | null;
  download_url: string | null;
  // Whose data this is: the boat, or one crew member (wearables). Without it a
  // multi-watch session can't tell two people's heart rates apart. Physio
  // streams the current user may not see are omitted from the response
  // entirely — see backend/auth/permissions.py::session_physio_visible_to.
  subject_type?: "boat" | "crew_member";
  subject_user_id?: UUID | null;
  physio_shared?: boolean;
}

// --- personal health data --------------------------------------------------------------

// One sample of a wearable scalar series. The value key varies by sensor:
// bpm (heart_rate), kcal (energy, cumulative), ms (hrv), brpm (respiration).
// `t` is an ISO 8601 UTC string — unlike VmgPoint.timestamp, which is seconds.
export interface ScalarSample {
  t: string;
  bpm?: number;
  kcal?: number;
  ms?: number;
  brpm?: number;
}

export interface PhysioStats {
  avg_hr_bpm: number | null;
  max_hr_bpm: number | null;
  min_hr_bpm: number | null;
  total_kcal: number | null;
  avg_kcal_per_min: number | null;
  avg_hrv_ms: number | null;
  avg_resp_brpm: number | null;
  hr_duration_s: number | null;
  computed_at: string | null;
}

export interface HrZone {
  zone: number; // 1–5
  min_bpm: number;
  max_bpm: number;
}

// Derived from the *subject's* profile (date of birth, optional resting/max
// heart rate), aged to the session date. `basis`/`method` say how, because a
// zone boundary estimated from age is not a measurement and must be labelled
// as such. Null when their profile can't support any zones.
export interface HrZones {
  hr_max_bpm: number;
  basis: "measured" | "tanaka";
  method: "hrr" | "pct_max";
  zones: HrZone[];
}

// One crew member's health data for a session. The API only returns entries
// the caller is allowed to see, and an empty array when nothing is visible —
// so "nobody wore a watch" and "someone did, privately" look identical.
export interface SessionPhysio {
  session_upload_id: UUID;
  subject_user_id: UUID | null;
  user: UserSummary | null;
  shared: boolean;
  is_self: boolean;
  stats: PhysioStats | null;
  hr_zones: HrZones | null;
  streams: SessionStream[];
}

// --- navigation source -----------------------------------------------------------------

// A GPS track a session could use, with the numbers needed to choose between
// them. Only listed when there are at least two — see services/nav_source.py.
export interface NavSourceCandidate {
  session_upload_id: UUID;
  device: {
    id: UUID | null;
    nickname: string | null;
    category: "boat_tracker" | "wearable" | null;
    type_name: string | null;
  } | null;
  subject_type: "boat" | "crew_member";
  subject_user_id: UUID | null;
  user: UserSummary | null;
  row_count: number | null;
  sample_rate_hz: number | null;
  uploaded_at: string;
  // Span of this track, and how many seconds of the session's own window it
  // covers — DB columns now (session_streams.first_t/last_t), so they arrive
  // without `quality`. Null on tracks recorded before those columns existed.
  first_t: string | null;
  last_t: string | null;
  duration_s: number | null;
  coverage_s: number | null;
  session_started_at: string | null;
  session_ended_at: string | null;
  // Still only measured with `quality=true`: it needs the series itself.
  gap_count: number | null;
  // is_primary = explicitly chosen; is_resolved = what the app reads today,
  // which differs when no choice was ever made and the ranking decided.
  is_primary: boolean;
  is_resolved: boolean;
}

/** Someone is recording on one of my boats right now. Presence only: no
 * session exists yet, and this is a hint for the UI — never a permission. */
export interface LiveRecording {
  id: UUID;
  boat_id: UUID;
  boat_name: string | null;
  activity_id: UUID | null;
  activity_name: string | null;
  started_at: string;
  last_seen_at: string;
  user_id: UUID;
  user: UserSummary | null;
}

export interface SessionStats {
  distance_m: number | null;
  avg_speed_kts: number | null;
  max_speed_kts: number | null;
  duration_s: number | null;
  avg_polar_pct: number | null;
  max_polar_pct: number | null;
  computed_at: string | null;
}

// A user's own reusable snippet to prefill the session-notes textarea (see
// noteTemplatesService) — private to the owner, no sharing.
export interface NoteTemplate {
  id: UUID;
  name: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export type SailingRole = "skipper" | "crew" | "guest";

export interface SessionCrew {
  user_id: UUID;
  sailing_role: SailingRole;
  user?: UserSummary | null;
}

/** A photo attached to a session (GET /sessions/{id}/photos) — an `ImageRef`
 * plus who added it and when. A session is routinely co-owned by two crew who
 * recorded the same outing, so a gallery has to be able to attribute each
 * shot rather than presenting them all as one person's. */
export interface SessionPhoto extends ImageRef {
  created_at: string;
  created_by: UUID | null;
  user: UserSummary | null;
}

/** The same photo seen from its activity (GET /activities/{id}/photos), which
 * mixes the sessions of several boats — hence the extra provenance. */
export interface ActivityPhoto extends SessionPhoto {
  session_id: UUID;
  boat: { id: UUID; name: string; sail_number: string | null } | null;
}

// --- session analysis ------------------------------------------------------------------

/** One detected tack/gybe. `*_time` are unix-epoch seconds (worker native). */
export interface SessionManeuver {
  id: UUID;
  maneuver_type: "tack" | "gybe" | "course_change";
  // Frozen at whatever the pipeline first assigned; unaffected by a user
  // correction (unlike maneuver_type). See PATCH .../maneuvers/{id}.
  original_maneuver_type: "tack" | "gybe" | "course_change";
  corrected_by_user: boolean;
  // 'detected' = pipeline output (the default). 'manual' = user-added via
  // POST .../maneuvers. See PATCH .../maneuvers/{id}/reject and
  // DELETE .../maneuvers/{id}.
  source: "detected" | "manual";
  // User said "not a real maneuver" — kept, not deleted, so it survives a
  // reanalysis without reappearing as a fresh row. Only ever true for
  // source === "detected".
  rejected: boolean;
  // True between a manual maneuver's creation and the worker's async stat
  // computation landing — stat fields below are 0.0 sentinels until then.
  pending: boolean;
  start_time: number;
  end_time: number;
  duration_sec: number;
  speed_loss_kts: number;
  speed_before_kts: number;
  speed_min_kts: number;
  speed_after_kts: number;
  recovery_time_sec: number;
  heading_change_deg: number;
  distance_lost_m: number | null;
  start_lat: number | null;
  start_lon: number | null;
  // Statistical feature vector computed at detection (e.g. max_heel_deg) —
  // see workers/process_upload/processing/maneuver_features.py.
  features: Record<string, unknown> | null;
}

/** One straight-line leg between maneuvers. */
export interface SessionLeg {
  id: UUID;
  leg_type: "upwind" | "downwind" | "reach";
  /** A reach leg sailed as part of an upwind beat (tacks on both sides). */
  in_beat: boolean;
  /** A reach leg sailed as part of a downwind run (gybes on both sides). */
  in_run: boolean;
  start_time: number;
  end_time: number;
  duration_sec: number;
  distance_nm: number;
  avg_speed_kts: number;
  max_speed_kts: number;
  avg_vmg_kts: number;
  avg_heel_deg: number | null;
  avg_twa_deg: number | null;
  tack: "port" | "starboard" | null;
  std_heading_deg: number;
  num_points: number;
  start_lat: number | null;
  start_lon: number | null;
  end_lat: number | null;
  end_lon: number | null;
}

export interface VmgPoint {
  timestamp: number;
  vmg_kts: number;
  twa_deg: number;
  boat_speed_kts: number;
  tws_kts: number | null;
}

/** One point of the true wind this session's own analysis settled on (see
 * workers/process_upload/processing/wind_estimation.py) — preferred over
 * the ephemeral WindCard/map live snapshot when present, since it's what
 * VMG/polar/legs were actually computed against. */
export interface TrueWindPoint {
  timestamp: number;
  twd_deg: number | null;
  tws_kts: number | null;
  /** Only where a source behind the estimate reported gusts. */
  gust_kts?: number | null;
  twa_deg?: number | null;
  boat_speed_kts?: number;
  heading_deg?: number;
  source?: string;
}

/** Per-variable {mean,max,std,…} distributions (speed/apparent wind/heel/pitch). */
export type SensorStats = Record<string, Record<string, number>>;

export interface CorrelationMatrix {
  variables: string[];
  matrix: Record<string, Record<string, number>>;
}

/** `GET /sessions/{id}/analysis` — the DB-assembled analysis. Polar and scalar
 * stats come from their own endpoints (`/polar-points`, `/stats`). */
export interface SessionAnalysis {
  maneuvers: SessionManeuver[];
  legs: SessionLeg[];
  maneuver_summary: Record<string, unknown> | null;
  leg_comparison: Record<string, unknown> | null;
  correlations: CorrelationMatrix | null;
  violin: Record<string, Record<string, ViolinMetric>> | null;
  sensor_stats: SensorStats | null;
  vmg_series: VmgPoint[] | null;
  /** Max-speed-per-bucket "target" polar (vs. `points` from `/polar-points`,
   * which is the average/actual-performance polar). */
  polar_target: PolarPoint[] | null;
  true_wind: TrueWindPoint[] | null;
  computed_at: string | null;
  /** `"no_wind_data"` when the session had neither an onboard sensor nor a
   * station/model wind source — every wind-dependent block is empty, but
   * summary stats (distance, speed) still exist elsewhere on the page. */
  unavailable_reason?: "no_wind_data" | null;
}

export interface ViolinMetric {
  values: number[];
  mean: number;
  median: number;
  std: number;
  min: number;
  max: number;
  q25: number;
  q75: number;
}

/** Empirical per-session polar point (`GET /polar-points?session_id=`). */
export interface PolarPoint {
  twa_deg: number;
  tws_kts: number;
  speed_kts: number;
  vmg_kts: number | null;
  sample_count: number | null;
}

/** Canonical processed GPS point (worker output / GPX parse). */
export interface GpsPoint {
  t: string; // ISO timestamp
  lat: number;
  lon: number;
  speed_kn?: number | null;
  course?: number | null;
}

// --- imports --------------------------------------------------------------------------

export type ImportStatus = "pending" | "processing" | "processed" | "failed";

export interface ImportRow {
  id: UUID;
  original_filename: string;
  status: ImportStatus;
  error: string | null;
  session_id?: UUID | null;
  created_at: string;
}

/** Only `POST /imports/{id}/complete` carries this — `GET /imports/{id}`,
 * which the wizard polls afterwards, does not. It is the one moment the
 * uploader learns their track was joined to an outing that was already
 * there (backend/services/ingestion.py::resolve_session). */
export interface ImportCompleted extends ImportRow {
  session_upload_id: UUID;
  session_id: UUID;
  session_merged: boolean;
  session_crew: UserSummary[];
}

export interface ImportTicket {
  import_id: UUID;
  upload_url: string;
}

// --- regattas / races ------------------------------------------------------------------

export interface Regatta {
  id: UUID;
  name: string;
  description: string | null;
  image: ImageRef | null;
  club_id: UUID;
  class_id: UUID | null;
  scoring_system: string;
  start_date: string | null;
  end_date: string | null;
  status: string;
  race_days?: RaceDay[];
}

/** Start-list row. Distinct from RaceResult: an entry says a boat is expected
 * at the event and exists before the racing; a result carries scoring. Being
 * entered is what authorizes tagging a recording with one of its races. */
export interface RegattaEntry {
  id: UUID;
  regatta_id: UUID;
  /** Null for a manual entry (no linked boat record yet) — see `boat_name`/`sail_number`. */
  boat_id: UUID | null;
  boat_name: string | null;
  sail_number: string | null;
  /** Resolved server-side: from the linked boat if any, otherwise from the stored manual fields. */
  display_name: string;
  display_sail_number: string | null;
  source: "organizer" | "code";
  created_by: UUID | null;
  created_at: string;
  boat: { id: UUID; name: string; sail_number: string | null; boat_class_id: UUID | null } | null;
  /** Scoring division (category, e.g. "Catamarani"/"Derive"); null = unassigned. */
  division_id: UUID | null;
}

/** A per-regatta scoring division/category — each ranks independently
 * (see `RegattaStandings.divisions`). */
export interface RegattaDivision {
  id: UUID;
  regatta_id: UUID;
  name: string;
  sort_order: number;
  laps: number | null;
  created_at: string;
  entry_count?: number;
}

export interface RaceDay {
  id: UUID;
  regatta_id: UUID | null;
  date: string;
  notes: string | null;
  /** Optional because the `GET /racedays` list form omits it — but
   * `regattasService.get` always populates it, so a regatta's race days
   * carry their races without a query per day. */
  races?: Race[];
}

export interface Race {
  id: UUID;
  race_day_id: UUID;
  race_number: number;
  status: string;
  start_time: string | null;
  activity_id?: UUID | null;
  results?: RaceResult[];
  /** Scoring division this race belongs to; null = not division-scoped. */
  division_id: UUID | null;
}

export interface RaceResult {
  boat_id: UUID;
  session_id: UUID | null;
  finish_time: string | null;
  elapsed_time: number | null;
  corrected_time: number | null;
  position: number | null;
  score: number | null;
  status: string; // finished | dnf | dns | dsq…
}

/** One boat's line in a regatta's overall standings: its rank and total, plus
 * its result in every race keyed by race id (races it did not sail are simply
 * absent from the map). Boats on the start list that have not raced yet are
 * included too, at the bottom, with `total: 0` and an empty `races`. */
export interface StandingRow {
  rank: number;
  total: number;
  boat: { id: UUID; name: string; sail_number: string | null };
  races: Record<UUID, { position: number | null; score: number | null; status: string }>;
  /** Present when the regatta scores by division; the division this row ranks within. */
  division_id?: UUID | null;
}

/** A paper (manual) start-list entry: on the fleet list but with no boat
 * record, so it can never be ranked or scored. Keyed by entry id — it has no
 * boat id, and inventing a null one would put a phantom row in `standings`. */
export interface UnrankedStandingRow {
  entry_id: UUID;
  display_name: string | null;
  display_sail_number: string | null;
}

/** One division's own standings block within `RegattaStandings.divisions` —
 * same shape as the top-level series, scoped to one division (or the
 * `division: null` "no division" group). */
export interface DivisionStandings {
  division: { id: UUID; name: string; sort_order: number; laps: number | null } | null;
  entry_count: number;
  races: Array<{
    id: UUID;
    race_number: number;
    division_race_number: number;
    date: string | null;
    status: string;
    division_id: UUID | null;
  }>;
  standings: StandingRow[];
  unranked: UnrankedStandingRow[];
}

/** `GET /regattas/{id}/standings` — series standings computed server-side
 * (see backend/services/scoring.py), not derived in the client. `races` is
 * the column order: every row's `races` map is keyed by these ids. */
export interface RegattaStandings {
  scoring_system: string;
  races: Array<{
    id: UUID;
    race_number: number;
    date: string | null;
    status: string;
    division_id: UUID | null;
  }>;
  standings: StandingRow[];
  /** Paper entries, shown after the ranked rows and never mixed into them. */
  unranked: UnrankedStandingRow[];
  /** True when the organizer has published a manual override (`PUT .../official-standings`). */
  is_official: boolean;
  /** Per-division breakdown; empty when the regatta has no divisions. */
  divisions: DivisionStandings[];
}

export type ActivitySessionData = Record<
  UUID,
  {
    session_id: UUID;
    boat: {
      id: UUID;
      name: string;
      sail_number: string | null;
      hull_type?: HullType | null;
      silhouette?: string | null;
    } | null;
    sensors: Record<string, GpsPoint[]>;
  }
>;

/** `GET /races/{id}/data` — per-session windowed sensor data. */
export interface RaceData {
  race_id: UUID;
  activity_id: UUID | null;
  sessions: ActivitySessionData;
}

/** `GET /activities/{id}/data` — same shape as `RaceData` minus `race_id`. */
export interface ActivityData {
  activity_id: UUID;
  sessions: ActivitySessionData;
}

// --- wind ----------------------------------------------------------------------------

export interface WindStation {
  id: UUID;
  provider: string;
  external_station_id: string;
  name: string | null;
  station_type: string;
  lat: number | null;
  lng: number | null;
  keeps_local_history: boolean;
  /** Polled URL — only set for URL-based providers (cumulus_realtime,
   * cumulus_gauges_json); null for API-keyed providers (noaa_ndbc/metar). */
  source_url: string | null;
  /** Most recent cached reading — only present when the station list was
   * fetched with `include_last` (the map layer and the info page). */
  last_observation?: WindObservation | null;
}

/** One problem keeping a station from contributing, from
 * GET /wind/stations/health (backend/services/wind_quality.py). */
export interface WindStationIssue {
  code: "no_coordinates" | "no_data" | "stale" | "faulty";
  detail: string;
}

export interface WindStationHealth {
  station_id: UUID;
  issues: WindStationIssue[];
}

/** GET /wind/sources — which models and station providers are integrated.
 * Derived server-side from open_meteo.MODEL_CANDIDATES, so the list never
 * drifts from what the estimate actually queries. */
export interface WindSources {
  models: Array<{ id: string; kind: "regional" | "global" }>;
  station_providers: string[];
}

export interface WindObservation {
  observed_at: string;
  twd_deg: number | null;
  tws_kts: number | null;
  gust_kts: number | null;
}

/** Quick live value for WindCard/map display — NOT the per-session
 * determined wind estimate (see MapView's `sessionWind` prop for that).
 * Nothing behind this is persisted; `provider` is either a real station's
 * (with `station_name`) or `"open_meteo"` (with `model`). */
/** A single contributing reading behind a fused `WindSnapshot` — see
 * `sources` below. Sorted by `weight_share` descending by the backend. */
export interface WindSnapshotSource {
  type: "real_station" | "model_regional" | "model_global" | "grid_estimate" | "gps_tack";
  name: string | null;
  weight_share: number; // 0..1
}

/** `GET /wind/nearest` response. Since the fusion rollout this is the same
 * estimator the per-session analysis uses, evaluated live at one point —
 * `sources`/`confidence`/`latest_observed_at` are present on that shape
 * (`provider: "fusion"`). An older server may still answer with the
 * pre-fusion single-source shape (a real station or an unblended Open-Meteo
 * reading) — `station_name`/`model` set, no `sources` — so every consumer
 * of this type has to tolerate both. */
export interface WindSnapshot {
  provider: string;
  station_name?: string | null;
  model?: string | null;
  lat: number;
  lng: number;
  observed_at: string;
  twd_deg: number | null;
  tws_kts: number | null;
  gust_kts: number | null;
  confidence?: number;
  /** Newest underlying reading behind the estimate — absent (and thus
   * falling back to `observed_at`) on the pre-fusion shape. */
  latest_observed_at?: string | null;
  /** Present only on the fused shape, sorted by `weight_share` descending. */
  sources?: WindSnapshotSource[];
}

// --- rbac ------------------------------------------------------------------------------

export interface Role {
  id: UUID;
  name: string;
  description: string | null;
}

export interface UserRole {
  id: UUID;
  role_id: UUID;
  role?: string;
  scope_club_id: UUID | null;
}

// --- app config --------------------------------------------------------------------------

/** Singleton settings row — see backend/db/models/app_config.py.
 * `min_native_version_*` gates the native app per platform
 * (NativeVersionGate); null means no gate enforced for that platform. */
export interface AppConfig {
  min_native_version_android: string | null;
  min_native_version_ios: string | null;
}

// --- progress ------------------------------------------------------------------

export interface ProgressTotals {
  sessions: number;
  days: number;
  distance_m: number;
  duration_s: number;
  boats: number;
  /** The caller's own active energy; 0 when nobody wore a watch. */
  kcal: number;
}

export interface ProgressBest {
  metric: "max_speed_kts" | "distance_m" | "duration_s" | "avg_polar_pct" | "max_hr_bpm";
  value: number;
  session_id: UUID;
  activity_id: UUID;
  boat_id: UUID;
  boat_name: string | null;
  occurred_at: string;
}

export interface ProgressBoat {
  boat_id: UUID;
  name: string | null;
  sessions: number;
  distance_m: number;
  duration_s: number;
}

export interface UserProgress {
  year: number;
  available_years: number[];
  totals: ProgressTotals;
  previous: ProgressTotals;
  by_month: number[];
  previous_by_month: number[];
  personal_bests: ProgressBest[];
  by_boat: ProgressBoat[];
}

// --- operator diagnostics (/api/admin, superadmin-only, audited) ----------------------

export interface AdminUserDetail {
  user: User & { profile_image?: ImageRef | null };
  counts: {
    boats: number;
    activities: number;
    sessions: number;
    devices: number;
    clubs: number;
    groups: number;
    roles: number;
  };
}

// Deliberately without note text: crew notes are private to that session's crew
// and the boat's managers, and a superadmin is not one of those audiences.
export interface AdminSessionSummary {
  id: UUID;
  activity_id: UUID;
  boat_id: UUID;
  boat: { id: UUID; name: string; sail_number: string | null } | null;
  started_at: string | null;
  ended_at: string | null;
  status: SessionStatus;
  notes_shared: boolean;
  has_notes: boolean;
}

export type AdminAccessAction =
  | "user.detail"
  | "user.boats"
  | "user.activities"
  | "user.sessions";

// actor/target go null when that user is deleted (the FKs are ON DELETE SET
// NULL) — the record that an access happened outlives its subject.
export interface AdminAccessLogEntry {
  id: UUID;
  actor_user_id: UUID | null;
  target_user_id: UUID | null;
  action: AdminAccessAction;
  created_at: string;
  actor: UserSummary | null;
  target: UserSummary | null;
}

/** Who/what an activity or regatta is attributed to, shown as an extra badge
 * next to the kind badge (personal vs. club vs. group — color + text, not
 * just color, per the diario redesign). */
export type Ownership = {
  // "crew" = an outing someone else created that I was aboard for; it reaches
  // my diary through session_crew, not through authorship.
  kind: "personal" | "crew" | "club" | "group";
  name?: string;
};

export type EventItem =
  | {
      kind: "regatta";
      id: UUID;
      title: string;
      date: string | null;
      endDate: string | null;
      regatta: Regatta;
      ownership?: Ownership;
    }
  | {
      kind: "activity";
      id: UUID;
      title: string;
      date: string | null;
      endDate: null;
      activity: Activity;
      ownership?: Ownership;
    };

/** A race day the viewer recorded: their own track first, the regatta around it. */
export interface RegattaDayRef {
  race_day_id: UUID;
  date: string;
  day_number: number;
  race_numbers: number[];
}

export interface MyRegattaDay extends RegattaDayRef {
  regatta: Regatta;
  session: Pick<
    Session,
    "id" | "activity_id" | "started_at" | "thumbnail" | "cover_photo" | "photo_count"
  >;
  summary: ActivityOutingSummary | null;
  /** Further recordings of the same day, shortest last. */
  others: Array<Pick<Session, "id" | "activity_id" | "started_at">>;
}

export type SessionRegatta = RegattaDayRef & { id: UUID; name: string };

// --- gamification (private to the viewer) ---------------------------------------------

export type SkillKey = "tack" | "gybe" | "consistency";

export interface GameGrade {
  key: string;
  step: number;
  index: number;
  xp: number;
  xp_floor: number;
  xp_next: number | null;
}

export interface GameGoal {
  kind: "count" | "score";
  skill: "tack" | "gybe";
  hull: HullType;
  target: number;
  target_kept_pct: number | null;
  target_seconds: number | null;
}

export interface GameUnlock {
  id: string;
  tier: number;
}

export interface GameSkill {
  key: SkillKey;
  hull: HullType | null;
  level: number;
  max_level: number;
  form: number | null;
  kept_pct: number | null;
  seconds: number | null;
  resting: boolean;
  next: {
    level: number;
    min_score: number | null;
    score: number | null;
    outings: number;
    outings_needed: number;
    wind_bands: number;
    wind_bands_needed: number;
    years: number;
    years_needed: number;
  } | null;
}

export interface GameMedal {
  id: string;
  unlocked_at: string | null;
  session_id: UUID | null;
  activity_id: UUID | null;
  current: number;
  target: number;
}

export interface Gamification {
  grade: GameGrade;
  streak: { weeks: number; pauses_left: number; out_this_week: boolean; next_bonus: number };
  outings: number;
  more_active_than_pct: number | null;
  scorable: boolean;
  goal: GameGoal | null;
  skills: GameSkill[];
  medals: GameMedal[];
  unseen: GameUnlock[];
}

export interface GameOuting {
  day: string;
  sessions: number;
  counted: boolean;
  goal: GameGoal | null;
  goal_met: boolean;
  xp_presence: number;
  xp_goal: number;
  xp_record: number;
  xp_streak: number;
  streak_weeks: number;
  xp: number;
  grade: GameGrade;
  skills: {
    key: "tack" | "gybe";
    hull: HullType;
    maneuvers: number;
    kept_pct: number;
    seconds: number;
    score: number;
    previous_score: number | null;
    level: number;
    level_up: boolean;
  }[];
  unlocked: GameUnlock[];
  next_goal: GameGoal | null;
}

// --- Sailing quiz -----------------------------------------------------------

export type QuizIcon = "wind" | "maneuver" | "boat" | "rules" | "race" | "safety";

export interface QuizProgress {
  total: number;
  learned: number;
  to_review: number;
  tier: number;
}

export interface QuizTopicFields {
  title_it: string;
  title_en: string | null;
  description_it: string | null;
  description_en: string | null;
  icon: QuizIcon;
  position: number;
  published: boolean;
}

export type QuizTopic = QuizTopicFields & { id: UUID } & QuizProgress;

export interface QuizOverview {
  topics: QuizTopic[];
  last_answered_at: string | null;
}

export type FigureTone = "a" | "b" | "c" | "n";

interface FigureBase {
  alt_it: string;
  alt_en: string | null;
}

/** A tactical diagram on a 100 x 100 plan (see backend/schemas/quiz_figure.py).
 * ``kind`` is missing on figures stored before the other kinds existed. */
export interface TacticFigure extends FigureBase {
  kind?: "tactic";
  wind_from: number;
  wind_label: string | null;
  show_wind: boolean;
  zones: {
    x: number;
    y: number;
    start: number;
    end: number;
    radius: number;
    tone: FigureTone;
    label: string | null;
  }[];
  marks: { x: number; y: number; label: string | null }[];
  lines: {
    start: [number, number];
    end: [number, number];
    dashed: boolean;
    arrow: boolean;
    label: string | null;
  }[];
  paths: { points: [number, number][]; tone: FigureTone; dashed: boolean }[];
  boats: { x: number; y: number; heading: number; tone: FigureTone; label: string | null }[];
  notes: { x: number; y: number; text: string }[];
}

export type FlagColor = "red" | "blue" | "yellow" | "black" | "white" | "orange";
export type FlagLayer =
  | { shape: "rect"; color: FlagColor; x: number; y: number; w: number; h: number }
  | { shape: "circle"; color: FlagColor; x: number; y: number; r: number }
  | { shape: "poly"; color: FlagColor; points: [number, number][] };
export interface Flag {
  code: string | null;
  outline: "rect" | "swallow" | "pennant";
  field: FlagColor | null;
  layers: FlagLayer[];
  label: string | null;
}
export interface FlagFigure extends FigureBase {
  kind: "flag";
  flags: Flag[];
}

export type KnotRole = "standing" | "working" | "other" | "post";
export interface KnotFigure extends FigureBase {
  kind: "knot";
  id: string | null;
  step: number | null;
  strands: { points: [number, number][]; role: KnotRole }[];
  notes: { x: number; y: number; text: string }[];
}

export interface PartsFigure extends FigureBase {
  kind: "parts";
  base: "dinghy";
  highlight: string[];
  names: "all" | "highlight" | "none";
}

export interface TrimFigure extends FigureBase {
  kind: "trim";
  telltales: {
    height: number;
    side: "windward" | "leeward";
    state: "streaming" | "lifting" | "stalled";
  }[];
}

export interface BuoyFigure extends FigureBase {
  kind: "buoy";
  types: string[];
}

export type QuizFigure =
  | TacticFigure
  | FlagFigure
  | KnotFigure
  | PartsFigure
  | TrimFigure
  | BuoyFigure;

export interface QuizAsked {
  prompt: string;
  options: string[];
  /** One drawing per option, null for a plain one; the same in both languages. */
  option_figures?: (QuizFigure | null)[] | null;
}

export interface QuizRoundQuestion {
  id: UUID;
  topic_id: UUID;
  content_it: QuizAsked;
  content_en: QuizAsked | null;
  figure: QuizFigure | null;
}

export interface QuizVerdict {
  correct: boolean;
  correct_index: number;
  explanation_it: string;
  explanation_en: string | null;
  source_ref: string | null;
}

export interface QuizDaily {
  day: string;
  question: {
    id: UUID;
    content_it: QuizAsked;
    content_en: QuizAsked | null;
    figure: QuizFigure | null;
  } | null;
  answer: (QuizVerdict & { choice: number }) | null;
  /** The last seven days, oldest first; null where nothing was answered. */
  week: { day: string; correct: boolean | null }[];
}

export interface QuizContent {
  prompt: string;
  options: string[];
  explanation: string;
  option_figures?: (QuizFigure | null)[] | null;
}

export interface QuizQuestionFields {
  /** null: a question of the day. */
  topic_id: UUID | null;
  content_it: QuizContent;
  content_en: QuizContent | null;
  correct_index: number;
  source_ref: string | null;
  figure: QuizFigure | null;
  published: boolean;
}

export type QuizQuestion = QuizQuestionFields & { id: UUID };
export type QuizManagedTopic = QuizTopicFields & { id: UUID; total: number };

/** A wind band in knots; `to: null` means "and above". */
export interface RigBand {
  from: number;
  to: number | null;
}

export interface RigTable {
  bands: RigBand[];
  rows: { name: string; cells: string[] }[];
}

/** What the editor writes — see POST/PATCH /boats/{id}/rig-sheets. */
export interface RigSheetDraft {
  name: string;
  table: RigTable;
  base_band: number | null;
  note: string | null;
  sheet_date: string | null;
  /** The outing it was used in; only read on create. */
  session_id?: UUID | null;
}

export interface RigSheet extends RigSheetDraft {
  id: UUID;
  boat_id: UUID;
  is_reference: boolean;
  /** Of the linked outing, to build its page URL. */
  activity_id: UUID | null;
  created_at: string;
  author: { id: UUID; first_name?: string | null; last_name?: string | null } | null;
  can_edit: boolean;
  photos: ImageRef[];
}
