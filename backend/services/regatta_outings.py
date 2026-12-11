"""Which of a sailor's recordings were sailed at a regatta, day by day.

A crew records the whole day on the water (transfers and every race), usually
as a plain solo outing never attached to a race. So a session belongs to a race
day either because its activity is one of that day's races, or because it is a
solo outing, on that date, of a boat on the regatta's start list.
"""

import uuid
from datetime import timedelta

from ..repositories import get_repos


def match(started: dict, links, *, tz_offset_minutes: int = 0) -> dict:
    """``{session_id: (regatta_id, race_day_id)}``. ``links`` are candidates
    from ``repos.races.regatta_links``; a race attachment beats the start-list
    guess, which only holds on the race day itself. ``started`` maps each
    session id to its start."""
    out: dict = {}
    for link in sorted(links, key=lambda l: l["via"] != "race"):
        sid = link["session_id"]
        if sid in out or sid not in started:
            continue
        if link["via"] != "race":
            at = started[sid]
            if at is None or (at + timedelta(minutes=tz_offset_minutes)).date() != link["date"]:
                continue
        out[sid] = (link["regatta_id"], link["race_day_id"])
    return out


def _length(session, stats) -> float:
    if stats is not None and stats.duration_s:
        return stats.duration_s
    if session.started_at and session.ended_at:
        return (session.ended_at - session.started_at).total_seconds()
    return 0


def _day_info(regatta_id: uuid.UUID) -> dict:
    """``{race_day_id: {date, day_number, race_numbers}}`` for one regatta."""
    repos = get_repos()
    days = sorted(repos.racedays.list(regatta_id=regatta_id), key=lambda d: d.date)
    numbers: dict = {d.id: [] for d in days}
    for race in repos.races.list_for_racedays([d.id for d in days]):
        numbers[race.race_day_id].append(race.race_number)
    return {d.id: {"date": d.date, "day_number": i, "race_numbers": numbers[d.id]}
            for i, d in enumerate(days, start=1)}


def matches(started: dict, *, tz_offset_minutes: int = 0) -> dict:
    links = get_repos().races.regatta_links(list(started))
    return match(started, links, tz_offset_minutes=tz_offset_minutes)


def my_days(user_id: uuid.UUID, *, tz_offset_minutes: int = 0) -> list[dict]:
    """The race days the sailor recorded, newest first: the longest recording
    of each day plus any others."""
    repos = get_repos()
    sessions = repos.sessions.list_for_user(user_id, aboard=True)
    found = matches({s.id: s.started_at for s in sessions}, tz_offset_minutes=tz_offset_minutes)

    by_day: dict = {}
    for session in sessions:
        if session.id in found:
            by_day.setdefault(found[session.id], []).append(session)

    info: dict = {}
    out = []
    for (regatta_id, race_day_id), recorded in by_day.items():
        if regatta_id not in info:
            info[regatta_id] = _day_info(regatta_id)
        recorded.sort(key=lambda s: _length(s, repos.sessions.get_stats(s.id)), reverse=True)
        out.append({"regatta_id": regatta_id, "race_day_id": race_day_id,
                    **info[regatta_id][race_day_id],
                    "session": recorded[0], "others": recorded[1:]})
    return sorted(out, key=lambda d: d["date"], reverse=True)


def for_session(session, *, tz_offset_minutes: int = 0) -> dict | None:
    """The regatta day one session was sailed at, or None."""
    found = matches({session.id: session.started_at},
                    tz_offset_minutes=tz_offset_minutes).get(session.id)
    if found is None:
        return None
    regatta_id, race_day_id = found
    regatta = get_repos().regattas.get(regatta_id)
    return {"id": regatta.id, "name": regatta.name, "race_day_id": race_day_id,
            **_day_info(regatta_id)[race_day_id]}
