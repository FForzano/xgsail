# Gamification

How XP, grades, skills, goals and milestones are computed. The numbers live in
`backend/gamification_rules.py` and `backend/gamification_reference.json`, the
engine in `backend/gamification.py`; this file says what they mean. Design intent: `docs/plans/plan-gamification.md`.

## Model

- **Computed on read.** `GET /api/users/me/gamification` replays every session
  the caller crewed (`session_crew`, never mere boat membership) through a pure
  engine. A reprocessed session cannot count twice and nothing is backfilled.
- **Only unlocks are stored** (`user_achievements`): they are never revoked, even
  if a later reanalysis or a new threshold would no longer grant them (a change of
  scoring may reset them with a migration, as `0070` did). A maneuver level from an
  outing older than 14 days is stored as already seen. A row with
  `seen_at` NULL still owes the sailor its celebration (`POST .../seen`), shown
  on whatever page the app opens on, except during the navigation display or a
  guided tour. A met goal and a personal record are stored the same way
  (`goal:<day>`, `record:<day>`), only for outings of the last 14 days.
- **An outing is a calendar day** in the caller's local time
  (`tz_offset_minutes`). It counts when its sessions total at least 20 minutes.

## XP and grades

| Source | XP |
|---|---|
| Outing that counts | 20 |
| The outing's goal met | 30 |
| Personal record (a skill's best score, or longest distance from the 4th outing) | 20 |

Capped at 70 a day, plus the streak bonus. Grades: Mozzo 0, Marinaio 150, Gabbiere 800, Nostromo 2500,
Capitano 6000, Ammiraglio 12000, each in three steps.

## Skills

**Virata** and **Abbattuta** get a score per maneuver, half for each of:

- **speed kept**: the slowest speed during the maneuver over the entry speed;
- **time**: from the start of the maneuver until the boat is back at 90% of the
  entry speed (`duration_sec + recovery_time_sec`).

Dinghy reference in medium wind:

| Score | Speed kept | Seconds |
|---|---|---|
| 90 | 80% | 10 |
| 70 | 65% | 15 |
| 50 | 50% | 20 |
| 0 | 25% | 40 |

Catamarans have their own thresholds, and all are relaxed in light and strong
wind. They are a first calibration on few tracks. Metres lost
(`distance_lost_m`) does not count: GPS noise swamps it. Boards, wings
and kites are not judged; a boat with no class or hull type is not either.
Only maneuvers with some way on (2 kn) and at least 20 s apart count, at most 30
per session, and a day needs 5 measured ones. Each skill is tracked per hull
type: catamaran tacks say nothing about a dinghy's.

Levels 1 to 8 require a median score over the latest outings, then more outings,
more wind strengths and, at the top, two calendar years. After 90 days off, the
first two outings back do not count against the level.

**Costanza** is the number of weeks with at least one outing, ever.

## Streak

Consecutive weeks with an outing. Up to two empty weeks in a row are forgiven.
The first outing of a week earns 5 XP for each week the streak already counted,
up to 20. A broken streak takes nothing back: only the bonus starts again.

## Medals

One-off milestones in four themes: outings and consistency, maneuvers and goals,
miles and long days, experiences (wind, regattas, boats, crew, hull types).
Thresholds stay reachable by someone who only sails in summer. Adding one is a
line in `MEDALS`, its name in both locales and its icon and theme in the
frontend; no migration, and whoever already earned it gets it on the next read.

An outing counts as a race when it is attached to a race, or is a solo
recording of a boat on a regatta's start list on one of its race days.

## Goal and debrief

One goal per outing, on the weakest skill: first complete 5 maneuvers, then reach
a score slightly above current form (never below it), shown as the speed to keep
and the seconds to recover. The session page shows
the debrief of that day (`GET .../gamification/outings/{session_id}`).

## Percentile

"More outings than X% of active sailors" appears only when at least 20 sailors
were active in the last 30 days. There are no rankings and no public metrics.

## Not in this version

Season goal, opt-in leaderboards, upwind and start skills, live drills on E1, and
a per-session results table (not needed while everything is computed on read).
