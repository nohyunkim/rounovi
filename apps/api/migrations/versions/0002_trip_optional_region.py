"""Allow a trip to start before its places determine a region."""

import sqlalchemy as sa
from alembic import op

revision = "0002_trip_optional_region"
down_revision = "0001_data_foundation"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("trips", "region_id", existing_type=sa.Uuid(), nullable=True)


def downgrade() -> None:
    connection = op.get_bind()
    if connection.scalar(sa.text("SELECT count(*) FROM trips WHERE region_id IS NULL")):
        raise RuntimeError("Assign a region to regionless trips before downgrading")
    op.alter_column("trips", "region_id", existing_type=sa.Uuid(), nullable=False)
