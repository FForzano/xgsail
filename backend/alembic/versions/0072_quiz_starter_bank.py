"""Starter quiz: topics, questions and the question-of-the-day pool, as ordinary rows.

The bank in ``alembic/data`` is frozen with this revision: later changes happen
in the admin panel or in a new revision. It lists the right answer first.

Revision ID: 0072
Revises: 0071
"""

import json
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = '0072'
down_revision: Union[str, None] = '0071'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

BANK = Path(__file__).resolve().parent.parent / 'data' / '0072_quiz_bank.json'
# Questions are listed by creation time, so each gets its own instant.
FIRST_CREATED = datetime(2026, 1, 1, tzinfo=timezone.utc)

topics = sa.table(
    'quiz_topics',
    sa.column('id', sa.Uuid()), sa.column('title_it'), sa.column('title_en'),
    sa.column('description_it'), sa.column('description_en'), sa.column('icon'),
    sa.column('position'), sa.column('published'),
)
questions = sa.table(
    'quiz_questions',
    sa.column('id', sa.Uuid()), sa.column('topic_id', sa.Uuid()),
    sa.column('content_it', sa.JSON()), sa.column('content_en', sa.JSON()),
    sa.column('correct_index'), sa.column('source_ref'), sa.column('published'),
    sa.column('figure', sa.JSON()),
    sa.column('created_at', sa.DateTime(timezone=True)),
)


def _id(name: str) -> uuid.UUID:
    """Stable, so that ``downgrade`` removes these rows and no others."""
    return uuid.uuid5(uuid.NAMESPACE_URL, f'xgsail:quiz:{name}')


def _bank(part: str = 'topics') -> list:
    return json.loads(BANK.read_text(encoding='utf-8'))[part]


def upgrade() -> None:
    # A database that already has a quiz keeps it as it is.
    if op.get_bind().execute(sa.select(topics.c.id).limit(1)).first():
        return
    created = FIRST_CREATED
    for position, topic in enumerate(_bank()):
        topic_id = _id(str(position))
        op.execute(topics.insert().values(
            id=topic_id, position=position, published=True, icon=topic['icon'],
            title_it=topic['title']['it'], title_en=topic['title']['en'],
            description_it=topic['description']['it'],
            description_en=topic['description']['en']))
        for number, question in enumerate(topic['questions']):
            created += timedelta(seconds=1)
            _question(f'{position}:{number}', topic_id, question, created)
    # The question-of-the-day pool: questions that belong to no topic.
    for number, question in enumerate(_bank('daily')):
        created += timedelta(seconds=1)
        _question(f'daily:{number}', None, question, created)


def _question(name: str, topic_id, question: dict, created: datetime) -> None:
    op.execute(questions.insert().values(
        id=_id(name), topic_id=topic_id, content_it=question['it'],
        content_en=question['en'], correct_index=0, source_ref=question.get('source_ref'),
        figure=question.get('figure'), published=True, created_at=created))


def downgrade() -> None:
    # Their questions and answers go with them (ON DELETE CASCADE).
    ids = [_id(str(position)) for position in range(len(_bank()))]
    op.execute(topics.delete().where(topics.c.id.in_(ids)))
    daily = [_id(f'daily:{number}') for number in range(len(_bank('daily')))]
    op.execute(questions.delete().where(questions.c.id.in_(daily)))
