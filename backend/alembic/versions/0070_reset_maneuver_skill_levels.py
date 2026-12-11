"""Gamification: forget the maneuver skill levels granted by the old scoring.

Tacks and gybes are now judged on speed kept and time to recover. An unlocked
level is normally never taken back, so the ones the metres-lost score handed out
are removed here; the next read re-grants those the new score still earns.

Revision ID: 0070
Revises: 0069
"""

from typing import Sequence, Union

from alembic import op

revision: str = '0070'
down_revision: Union[str, None] = '0069'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        "DELETE FROM user_achievements WHERE achievement_id LIKE 'skill:tack:%' "
        "OR achievement_id LIKE 'skill:gybe:%'")


def downgrade() -> None:
    # Nothing to restore: levels are recomputed from the sailing history.
    pass
