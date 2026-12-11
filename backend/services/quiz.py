"""Sailing quiz rules.

A question is *learned* once it has been answered right, and stays learned; it is
also *to review* while the latest answer to it is wrong. Everything here is
derived from the answer log, and none of it feeds sailing XP or grades.

The question of the day is a separate pool (questions without a topic): the
same one for everybody on a given day, answered once, never part of a round.
"""

import random
from dataclasses import dataclass
from datetime import date, datetime

ROUND_SIZE = 8
# Share of a topic learned that earns each mark.
TIER_SHARES = (0.4, 0.7, 1.0)


@dataclass
class QuestionState:
    learned: bool
    to_review: bool
    last_answered_at: datetime


def states(answers: "list[tuple]") -> "dict":
    """``answers`` are ``(question_id, correct, answered_at)``, oldest first."""
    found = {}
    for question_id, correct, answered_at in answers:
        previous = found.get(question_id)
        found[question_id] = QuestionState(
            learned=correct or (previous is not None and previous.learned),
            to_review=not correct,
            last_answered_at=answered_at,
        )
    return found


def tier_of(learned: int, total: int) -> int:
    if not total:
        return 0
    return sum(learned >= share * total for share in TIER_SHARES)


def progress(question_ids: "list", state: dict) -> dict:
    mine = [state[q] for q in question_ids if q in state]
    learned = sum(s.learned for s in mine)
    return {
        "total": len(question_ids),
        "learned": learned,
        "to_review": sum(s.to_review for s in mine),
        "tier": tier_of(learned, len(question_ids)),
    }


def pick_round(question_ids: "list", state: dict, size: int = ROUND_SIZE, rng=random) -> list:
    """Mistakes first, then unseen questions, then those seen longest ago."""
    def priority(question_id):
        s = state.get(question_id)
        if s is None:
            return (1, 0.0, rng.random())
        if s.to_review:
            return (0, 0.0, rng.random())
        return (2, s.last_answered_at.timestamp(), rng.random())

    picked = sorted(question_ids, key=priority)[:size]
    rng.shuffle(picked)
    return picked


def pick_daily(question_ids: "list", last_used: "dict[object, date]") -> "object | None":
    """Never used first, in the order given (oldest question first); once the
    pool has been through, whichever has waited longest."""
    if not question_ids:
        return None
    return min(question_ids, key=lambda q: last_used.get(q, date.min))


def daily_question(repo, day: date):
    """The question of ``day``, chosen and remembered on first request."""
    question_id = repo.daily_question_id(day)
    if question_id is None:
        pool = repo.list_daily(published_only=True)
        chosen = pick_daily([q.id for q in pool], repo.daily_history())
        if chosen is None:
            return None
        question_id = repo.assign_daily(day, chosen)
    return repo.get_question(question_id)
