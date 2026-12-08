"""Create the Phase 2 PostgreSQL data foundation."""

import sqlalchemy as sa
from alembic import op

revision = "0001_data_foundation"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "regions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(100), nullable=False),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("legal_region_code", sa.String(20), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_regions")),
        sa.UniqueConstraint("slug", name=op.f("uq_regions_slug")),
        sa.UniqueConstraint("legal_region_code", name=op.f("uq_regions_legal_region_code")),
    )
    op.create_table(
        "places",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("external_content_id", sa.String(100), nullable=True),
        sa.Column("region_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("category", sa.String(100), nullable=False),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column("latitude", sa.Numeric(9, 6), nullable=True),
        sa.Column("longitude", sa.Numeric(9, 6), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("synced_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("latitude BETWEEN -90 AND 90", name=op.f("ck_places_latitude_range")),
        sa.CheckConstraint(
            "longitude BETWEEN -180 AND 180", name=op.f("ck_places_longitude_range")
        ),
        sa.CheckConstraint(
            "(latitude IS NULL) = (longitude IS NULL)", name=op.f("ck_places_coordinates_pair")
        ),
        sa.ForeignKeyConstraint(
            ["region_id"],
            ["regions.id"],
            name=op.f("fk_places_region_id_regions"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_places")),
        sa.UniqueConstraint("external_content_id", name=op.f("uq_places_external_content_id")),
    )
    op.create_index(op.f("ix_places_region_id"), "places", ["region_id"])
    op.create_index("ix_places_region_category", "places", ["region_id", "category"])
    op.create_table(
        "trips",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("region_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("travelers_count", sa.Integer(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("start_date <= end_date", name=op.f("ck_trips_date_order")),
        sa.CheckConstraint(
            "travelers_count BETWEEN 1 AND 100", name=op.f("ck_trips_travelers_count_range")
        ),
        sa.CheckConstraint("version >= 1", name=op.f("ck_trips_version_positive")),
        sa.ForeignKeyConstraint(
            ["region_id"],
            ["regions.id"],
            name=op.f("fk_trips_region_id_regions"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_trips")),
    )
    op.create_index(op.f("ix_trips_owner_id"), "trips", ["owner_id"])
    op.create_index(op.f("ix_trips_region_id"), "trips", ["region_id"])
    op.create_index("ix_trips_owner_created", "trips", ["owner_id", "created_at"])
    op.create_table(
        "place_images",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("place_id", sa.Uuid(), nullable=False),
        sa.Column("image_url", sa.Text(), nullable=False),
        sa.Column("license_type", sa.String(100), nullable=False),
        sa.Column("credit", sa.String(300), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.CheckConstraint("sort_order >= 0", name=op.f("ck_place_images_sort_order_nonnegative")),
        sa.ForeignKeyConstraint(
            ["place_id"],
            ["places.id"],
            name=op.f("fk_place_images_place_id_places"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_place_images")),
        sa.UniqueConstraint("place_id", "sort_order", name="uq_place_images_place_sort"),
    )
    op.create_index(op.f("ix_place_images_place_id"), "place_images", ["place_id"])
    op.create_table(
        "favorites",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("place_id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["place_id"],
            ["places.id"],
            name=op.f("fk_favorites_place_id_places"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", "place_id", name=op.f("pk_favorites")),
    )
    op.create_index(op.f("ix_favorites_place_id"), "favorites", ["place_id"])
    op.create_table(
        "trip_items",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("trip_id", sa.Uuid(), nullable=False),
        sa.Column("place_id", sa.Uuid(), nullable=True),
        sa.Column("visit_date", sa.Date(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.Column("start_time", sa.Time(), nullable=True),
        sa.Column("duration_min", sa.Integer(), nullable=True),
        sa.Column("memo", sa.Text(), nullable=True),
        sa.Column("manual_place_name", sa.String(200), nullable=True),
        sa.Column("manual_address", sa.Text(), nullable=True),
        sa.Column("manual_latitude", sa.Numeric(9, 6), nullable=True),
        sa.Column("manual_longitude", sa.Numeric(9, 6), nullable=True),
        sa.Column("snapshot_name", sa.String(200), nullable=False),
        sa.Column("snapshot_address", sa.Text(), nullable=True),
        sa.Column("snapshot_latitude", sa.Numeric(9, 6), nullable=True),
        sa.Column("snapshot_longitude", sa.Numeric(9, 6), nullable=True),
        sa.CheckConstraint("sort_order >= 0", name=op.f("ck_trip_items_sort_order_nonnegative")),
        sa.CheckConstraint(
            "duration_min IS NULL OR duration_min > 0", name=op.f("ck_trip_items_duration_positive")
        ),
        sa.CheckConstraint(
            "manual_latitude BETWEEN -90 AND 90", name=op.f("ck_trip_items_manual_latitude_range")
        ),
        sa.CheckConstraint(
            "manual_longitude BETWEEN -180 AND 180",
            name=op.f("ck_trip_items_manual_longitude_range"),
        ),
        sa.CheckConstraint(
            "(manual_latitude IS NULL) = (manual_longitude IS NULL)",
            name=op.f("ck_trip_items_manual_coordinates_pair"),
        ),
        sa.CheckConstraint(
            "snapshot_latitude BETWEEN -90 AND 90",
            name=op.f("ck_trip_items_snapshot_latitude_range"),
        ),
        sa.CheckConstraint(
            "snapshot_longitude BETWEEN -180 AND 180",
            name=op.f("ck_trip_items_snapshot_longitude_range"),
        ),
        sa.CheckConstraint(
            "(snapshot_latitude IS NULL) = (snapshot_longitude IS NULL)",
            name=op.f("ck_trip_items_snapshot_coordinates_pair"),
        ),
        sa.ForeignKeyConstraint(
            ["trip_id"], ["trips.id"], name=op.f("fk_trip_items_trip_id_trips"), ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["place_id"],
            ["places.id"],
            name=op.f("fk_trip_items_place_id_places"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_trip_items")),
        sa.UniqueConstraint(
            "trip_id", "visit_date", "sort_order", name="uq_trip_items_trip_day_sort"
        ),
    )
    op.create_index(op.f("ix_trip_items_trip_id"), "trip_items", ["trip_id"])
    op.create_index(op.f("ix_trip_items_place_id"), "trip_items", ["place_id"])
    op.create_index("ix_trip_items_trip_day", "trip_items", ["trip_id", "visit_date"])
    op.create_table(
        "share_links",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("trip_id", sa.Uuid(), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "expires_at IS NULL OR expires_at > created_at",
            name=op.f("ck_share_links_expiry_after_create"),
        ),
        sa.CheckConstraint(
            "revoked_at IS NULL OR revoked_at >= created_at",
            name=op.f("ck_share_links_revoked_after_create"),
        ),
        sa.ForeignKeyConstraint(
            ["trip_id"], ["trips.id"], name=op.f("fk_share_links_trip_id_trips"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_share_links")),
        sa.UniqueConstraint("token_hash", name=op.f("uq_share_links_token_hash")),
    )
    op.create_index(op.f("ix_share_links_trip_id"), "share_links", ["trip_id"])
    op.create_index(op.f("ix_share_links_expires_at"), "share_links", ["expires_at"])


def downgrade() -> None:
    op.drop_table("share_links")
    op.drop_table("trip_items")
    op.drop_table("favorites")
    op.drop_table("place_images")
    op.drop_table("trips")
    op.drop_table("places")
    op.drop_table("regions")
