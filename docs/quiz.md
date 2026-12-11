# Sailing quiz

Short rounds of multiple-choice questions on wind, manoeuvres, the boat, right of
way, racing and safety. Questions are written for XGSail; sailing manuals are
only an inspiration, never copied.

## Rules

- A round is up to `ROUND_SIZE` (8) published questions, from one topic or from
  all of them. Questions last answered wrong come first, then never seen ones,
  then learned ones.
- A question answered right once stays learned. If the latest answer is wrong it
  is also "to review".
- Topic tiers (bronze, silver, gold) are 40%, 70% and 100% learned. They are
  computed on read from `quiz_answers`, so adding questions can lower a tier.
- The quiz is separate from outing XP and grades: nobody climbs a grade without
  sailing. There is no streak; the "in a row" counter lives only in the round on
  screen.

## Question of the day

One question a day, outside the learning paths. It comes from its own pool:
questions with no topic (`topic_id` NULL), which never appear in a topic, a
round, a tier or "learned".

- Everybody gets the same question on a given day. It is fixed on the first
  request of that day (`quiz_daily`, first writer wins), so adding or
  unpublishing questions later that day changes nothing for today.
- Choice (`pick_daily`): a question never used before first, in creation order;
  once all have been used, the one that has waited longest.
- One answer per user per day, enforced by a unique index on
  `quiz_answers (user_id, day)` (ordinary answers have `day` NULL). It is not an
  ordinary answer: it does not count in rounds, tiers or `last_answered_at`.
- The client sends its own calendar day; the server accepts only the UTC day
  plus or minus one (422 otherwise), which covers every timezone.
- No streak. The page and the hub card show the last seven days (right, wrong,
  left blank): a missed day costs nothing to lose.
- API: `GET /api/quiz/daily?day=YYYY-MM-DD`, `POST /api/quiz/daily`
  `{day, choice}` (409 if already answered), `GET /api/quiz/manage/daily/questions`;
  managing a question with no topic uses the same create/update/delete endpoints.

## Tactical figures

A question may carry a diagram (`quiz_questions.figure`, JSON): a 100 x 100 plan
with the wind from the top unless `wind_from` says otherwise, `y` growing
downwards and a heading of 0 pointing up. It holds marks, dashed or solid guide
lines (laylines, the start line), routes with an arrow, boats (heading, tone
`a`/`b`/`c`) and short notes, plus a required `alt_it` (and optional `alt_en`)
that is the figure's accessible description. The client draws it as SVG from
these numbers (`TacticFigure`), so a figure is data, never markup, and every
list and coordinate is capped in `backend/schemas/quiz_figure.py`. Labels are
language-neutral on purpose (A, B, 12°): the prompt and options carry the words,
and options never rely on colour alone. Admins edit the JSON in the question
form, with a live preview. The starter bank has three (crossing on opposite
tacks, the favoured end of the start line, an early layline).

## Where it shows

`/quiz` (topics and the question of the day), `/quiz/daily` and `/quiz/:topicId`
(a round, `all` for mixed). The question of the day (`DailyQuestion`) is answered in place, with no page in
between. In the diary it is never a block of the page: `DailyPrompt` opens it once a
day in a bottom sheet (the day is remembered in `localStorage`, `sf_quiz_daily_offered`;
closing the sheet means being left alone until tomorrow) and keeps it behind a small
sun button in the diary toolbar, dotted while unanswered. On Progress and the hub it
is a card inline (open) or one slim row linking to `/quiz` (answered). A round is offered by one row on
Progress and by a dismissible row in the diary, after the second entry, hidden on a
day already played and for a week once closed. The sheet is the quiz's only popup,
once a day; no count badges, no notifications. Reopened after answering, the sheet and
`/quiz/daily` show a recap (outcome, right answer, explanation, week), never the question
and its options again.

## Managing questions

Superadmins use `/admin/quiz` (API: `/api/quiz/manage/...`); the first entry of
the list is the question-of-the-day pool. A question has an
Italian text, an optional English one with the same number of answers (2 to 4),
a short explanation and a reference such as a rule number. Unpublished topics
and questions are invisible to sailors. Deleting one also deletes the answers
given to it.

## Starter bank

Revision `0072` inserts the starting topics and questions as ordinary rows, from
`backend/alembic/data/0072_quiz_bank.json` (right answer first, clients
shuffle), plus a `daily` list for the question-of-the-day pool (31 questions).
It runs once per database and skips one that already has topics. From
then on they are edited or deleted like any other; more content shipped with the
code needs a new revision, not an edit of that file.

Racing questions refer to the Racing Rules of Sailing 2025-2028; review them
when the next edition applies.
