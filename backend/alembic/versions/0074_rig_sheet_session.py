"""Link a rig tuning sheet to the outing it was used in.

Revision ID: 0074
Revises: 0073
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = '0074'
down_revision: Union[str, None] = '0073'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('rig_sheets', sa.Column('session_id', sa.Uuid(), nullable=True))
    op.create_foreign_key(op.f('fk_rig_sheets_session_id_sessions'), 'rig_sheets', 'sessions',
                          ['session_id'], ['id'], ondelete='SET NULL')
    op.create_index(op.f('ix_rig_sheets_session_id'), 'rig_sheets', ['session_id'])


def downgrade() -> None:
    op.drop_index(op.f('ix_rig_sheets_session_id'), table_name='rig_sheets')
    op.drop_constraint(op.f('fk_rig_sheets_session_id_sessions'), 'rig_sheets',
                       type_='foreignkey')
    op.drop_column('rig_sheets', 'session_id')
