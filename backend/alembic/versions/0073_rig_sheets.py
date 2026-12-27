"""Rig tuning sheets and their photos.

Revision ID: 0073
Revises: 0072
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = '0073'
down_revision: Union[str, None] = '0072'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _id() -> sa.Column:
    return sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False)


def upgrade() -> None:
    op.create_table(
        'rig_sheets',
        _id(),
        sa.Column('boat_id', sa.Uuid(), nullable=False),
        sa.Column('created_by', sa.Uuid(), nullable=True),
        sa.Column('name', sa.String(), nullable=False),
        sa.Column('table_data', sa.JSON(), nullable=False),
        sa.Column('base_band', sa.Integer(), nullable=True),
        sa.Column('note', sa.Text(), nullable=True),
        sa.Column('sheet_date', sa.Date(), nullable=True),
        sa.Column('is_reference', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(),
                  nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(),
                  nullable=False),
        sa.ForeignKeyConstraint(['boat_id'], ['boats.id'],
                                name=op.f('fk_rig_sheets_boat_id_boats'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['created_by'], ['users.id'],
                                name=op.f('fk_rig_sheets_created_by_users'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_rig_sheets')),
    )
    op.create_index(op.f('ix_rig_sheets_boat_id'), 'rig_sheets', ['boat_id'])
    op.create_table(
        'rig_sheet_photos',
        _id(),
        sa.Column('sheet_id', sa.Uuid(), nullable=False),
        sa.Column('image_id', sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(['sheet_id'], ['rig_sheets.id'],
                                name=op.f('fk_rig_sheet_photos_sheet_id_rig_sheets'),
                                ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['image_id'], ['images.id'],
                                name=op.f('fk_rig_sheet_photos_image_id_images'),
                                ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_rig_sheet_photos')),
        sa.UniqueConstraint('sheet_id', 'image_id',
                            name=op.f('uq_rig_sheet_photos_sheet_id_image_id')),
    )


def downgrade() -> None:
    op.drop_table('rig_sheet_photos')
    op.drop_index(op.f('ix_rig_sheets_boat_id'), table_name='rig_sheets')
    op.drop_table('rig_sheets')
