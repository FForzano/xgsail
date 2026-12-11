"""Sailing quiz: topics, questions, the answer log and the question of the day.

Revision ID: 0071
Revises: 0070
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = '0071'
down_revision: Union[str, None] = '0070'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _id() -> sa.Column:
    return sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False)


def _timestamps() -> "tuple[sa.Column, sa.Column]":
    return tuple(
        sa.Column(name, sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)
        for name in ('created_at', 'updated_at'))


def _create_catalogue() -> None:
    op.create_table(
        'quiz_topics',
        _id(),
        sa.Column('title_it', sa.String(), nullable=False),
        sa.Column('title_en', sa.String(), nullable=True),
        sa.Column('description_it', sa.String(), nullable=True),
        sa.Column('description_en', sa.String(), nullable=True),
        sa.Column('icon', sa.String(), nullable=False),
        sa.Column('position', sa.Integer(), server_default=sa.text('0'), nullable=False),
        sa.Column('published', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        *_timestamps(),
        sa.CheckConstraint("icon IN ('wind', 'maneuver', 'boat', 'rules', 'race', 'safety')",
                           name=op.f('ck_quiz_topics_icon_allowed')),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_quiz_topics')),
    )
    op.create_table(
        'quiz_questions',
        _id(),
        sa.Column('topic_id', sa.Uuid(), nullable=True),
        sa.Column('content_it', sa.JSON(), nullable=False),
        sa.Column('content_en', sa.JSON(), nullable=True),
        sa.Column('correct_index', sa.Integer(), nullable=False),
        sa.Column('source_ref', sa.String(), nullable=True),
        sa.Column('figure', sa.JSON(), nullable=True),
        sa.Column('published', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        *_timestamps(),
        sa.CheckConstraint('correct_index >= 0 AND correct_index < 4',
                           name=op.f('ck_quiz_questions_correct_index_range')),
        sa.ForeignKeyConstraint(['topic_id'], ['quiz_topics.id'], ondelete='CASCADE',
                                name=op.f('fk_quiz_questions_topic_id_quiz_topics')),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_quiz_questions')),
    )
    op.create_index(op.f('ix_quiz_questions_topic_id'), 'quiz_questions', ['topic_id'])


def _create_answers() -> None:
    op.create_table(
        'quiz_answers',
        _id(),
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('question_id', sa.Uuid(), nullable=False),
        sa.Column('choice', sa.Integer(), nullable=False),
        sa.Column('correct', sa.Boolean(), nullable=False),
        sa.Column('answered_at', sa.DateTime(timezone=True), server_default=sa.func.now(),
                  nullable=False),
        sa.Column('day', sa.Date(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE',
                                name=op.f('fk_quiz_answers_user_id_users')),
        sa.ForeignKeyConstraint(['question_id'], ['quiz_questions.id'], ondelete='CASCADE',
                                name=op.f('fk_quiz_answers_question_id_quiz_questions')),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_quiz_answers')),
    )
    op.create_index('ix_quiz_answers_user_id_question_id', 'quiz_answers',
                    ['user_id', 'question_id'])
    op.create_index('uq_quiz_answers_user_id_day', 'quiz_answers', ['user_id', 'day'],
                    unique=True)
    op.create_table(
        'quiz_daily',
        sa.Column('day', sa.Date(), nullable=False),
        sa.Column('question_id', sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(['question_id'], ['quiz_questions.id'], ondelete='CASCADE',
                                name=op.f('fk_quiz_daily_question_id_quiz_questions')),
        sa.PrimaryKeyConstraint('day', name=op.f('pk_quiz_daily')),
    )


def upgrade() -> None:
    _create_catalogue()
    _create_answers()


def downgrade() -> None:
    op.drop_table('quiz_daily')
    op.drop_table('quiz_answers')
    op.drop_table('quiz_questions')
    op.drop_table('quiz_topics')
