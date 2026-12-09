from datetime import date, datetime, time
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    Time,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Region(Base):
    __tablename__ = "regions"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    slug: Mapped[str] = mapped_column(String(100), unique=True)
    name: Mapped[str] = mapped_column(String(100))
    legal_region_code: Mapped[str] = mapped_column(String(20), unique=True)

    places: Mapped[list["Place"]] = relationship(back_populates="region", passive_deletes=True)
    trips: Mapped[list["Trip"]] = relationship(back_populates="region", passive_deletes=True)


class Place(Base):
    __tablename__ = "places"
    __table_args__ = (
        CheckConstraint("latitude BETWEEN -90 AND 90", name="latitude_range"),
        CheckConstraint("longitude BETWEEN -180 AND 180", name="longitude_range"),
        CheckConstraint("(latitude IS NULL) = (longitude IS NULL)", name="coordinates_pair"),
        Index("ix_places_region_category", "region_id", "category"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    external_content_id: Mapped[str | None] = mapped_column(String(100), unique=True)
    region_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("regions.id", ondelete="RESTRICT"), index=True
    )
    name: Mapped[str] = mapped_column(String(200))
    category: Mapped[str] = mapped_column(String(100))
    address: Mapped[str | None] = mapped_column(Text)
    latitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    longitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    description: Mapped[str | None] = mapped_column(Text)
    synced_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    region: Mapped[Region] = relationship(back_populates="places")
    images: Mapped[list["PlaceImage"]] = relationship(back_populates="place", passive_deletes=True)
    favorites: Mapped[list["Favorite"]] = relationship(back_populates="place", passive_deletes=True)
    trip_items: Mapped[list["TripItem"]] = relationship(
        back_populates="place", passive_deletes=True
    )


class PlaceImage(Base):
    __tablename__ = "place_images"
    __table_args__ = (
        CheckConstraint("sort_order >= 0", name="sort_order_nonnegative"),
        UniqueConstraint("place_id", "sort_order", name="uq_place_images_place_sort"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    place_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("places.id", ondelete="CASCADE"), index=True
    )
    image_url: Mapped[str] = mapped_column(Text)
    license_type: Mapped[str] = mapped_column(String(100))
    credit: Mapped[str] = mapped_column(String(300))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    place: Mapped[Place] = relationship(back_populates="images")


class Trip(Base):
    __tablename__ = "trips"
    __table_args__ = (
        CheckConstraint("start_date <= end_date", name="date_order"),
        CheckConstraint("travelers_count BETWEEN 1 AND 100", name="travelers_count_range"),
        CheckConstraint("version >= 1", name="version_positive"),
        Index("ix_trips_owner_created", "owner_id", "created_at"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    # Supabase Auth UUID is validated by the future auth layer; no local auth.users FK.
    owner_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), index=True)
    region_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("regions.id", ondelete="RESTRICT"), index=True
    )
    title: Mapped[str] = mapped_column(String(200))
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    travelers_count: Mapped[int] = mapped_column(Integer, default=1)
    version: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    region: Mapped[Region | None] = relationship(back_populates="trips")
    items: Mapped[list["TripItem"]] = relationship(back_populates="trip", passive_deletes=True)
    share_links: Mapped[list["ShareLink"]] = relationship(
        back_populates="trip", passive_deletes=True
    )


class TripItem(Base):
    __tablename__ = "trip_items"
    __table_args__ = (
        CheckConstraint("sort_order >= 0", name="sort_order_nonnegative"),
        CheckConstraint("duration_min IS NULL OR duration_min > 0", name="duration_positive"),
        CheckConstraint("manual_latitude BETWEEN -90 AND 90", name="manual_latitude_range"),
        CheckConstraint("manual_longitude BETWEEN -180 AND 180", name="manual_longitude_range"),
        CheckConstraint(
            "(manual_latitude IS NULL) = (manual_longitude IS NULL)",
            name="manual_coordinates_pair",
        ),
        CheckConstraint("snapshot_latitude BETWEEN -90 AND 90", name="snapshot_latitude_range"),
        CheckConstraint("snapshot_longitude BETWEEN -180 AND 180", name="snapshot_longitude_range"),
        CheckConstraint(
            "(snapshot_latitude IS NULL) = (snapshot_longitude IS NULL)",
            name="snapshot_coordinates_pair",
        ),
        UniqueConstraint("trip_id", "visit_date", "sort_order", name="uq_trip_items_trip_day_sort"),
        Index("ix_trip_items_trip_day", "trip_id", "visit_date"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    trip_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("trips.id", ondelete="CASCADE"), index=True
    )
    place_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("places.id", ondelete="SET NULL"), index=True
    )
    visit_date: Mapped[date] = mapped_column(Date)
    sort_order: Mapped[int] = mapped_column(Integer)
    start_time: Mapped[time | None] = mapped_column(Time)
    duration_min: Mapped[int | None] = mapped_column(Integer)
    memo: Mapped[str | None] = mapped_column(Text)
    manual_place_name: Mapped[str | None] = mapped_column(String(200))
    manual_address: Mapped[str | None] = mapped_column(Text)
    manual_latitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    manual_longitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    snapshot_name: Mapped[str] = mapped_column(String(200))
    snapshot_address: Mapped[str | None] = mapped_column(Text)
    snapshot_latitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    snapshot_longitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))

    trip: Mapped[Trip] = relationship(back_populates="items")
    place: Mapped[Place | None] = relationship(back_populates="trip_items")


class Favorite(Base):
    __tablename__ = "favorites"

    user_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True)
    place_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("places.id", ondelete="CASCADE"),
        primary_key=True,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    place: Mapped[Place] = relationship(back_populates="favorites")


class ShareLink(Base):
    __tablename__ = "share_links"
    __table_args__ = (
        CheckConstraint(
            "expires_at IS NULL OR expires_at > created_at", name="expiry_after_create"
        ),
        CheckConstraint(
            "revoked_at IS NULL OR revoked_at >= created_at", name="revoked_after_create"
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    trip_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("trips.id", ondelete="CASCADE"), index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    trip: Mapped[Trip] = relationship(back_populates="share_links")
