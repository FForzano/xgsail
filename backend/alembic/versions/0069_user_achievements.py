"""Gamification: unlocked achievements, and reprocess unmeasured maneuvers.

Sessions analysed before ``distance_lost_m`` was computed would never score, so
they are marked stale for the neighbour wind auto-refresh processor, which
re-analyses them a few at a time (``services/wind_auto_refresh.py``).

Revision ID: 0069
Revises: 0068
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = '0069'
down_revision: Union[str, None] = '0068'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'user_achievements',
        sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('achievement_id', sa.String(), nullable=False),
        sa.Column('tier', sa.Integer(), nullable=False),
        sa.Column('unlocked_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('session_id', sa.Uuid(), nullable=True),
        sa.Column('seen_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE',
                                name=op.f('fk_user_achievements_user_id_users')),
        sa.ForeignKeyConstraint(['session_id'], ['sessions.id'], ondelete='SET NULL',
                                name=op.f('fk_user_achievements_session_id_sessions')),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_user_achievements')),
        sa.UniqueConstraint('user_id', 'achievement_id', 'tier',
                            name=op.f('uq_user_achievements_user_id_achievement_id_tier')),
    )
    op.execute(
        "UPDATE sessions SET wind_stale_at = now() WHERE id IN ("
        " SELECT session_id FROM session_maneuvers"
        " WHERE distance_lost_m IS NULL AND source = 'detected'"
        " AND maneuver_type IN ('tack', 'gybe'))"
    )


def downgrade() -> None:
    op.drop_table('user_achievements')
