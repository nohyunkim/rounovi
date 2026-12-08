from datetime import date, datetime, time
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class OrmSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class RegionRead(OrmSchema):
    id: UUID
    slug: str
    name: str
    legal_region_code: str


class PlaceRead(OrmSchema):
    id: UUID
    external_content_id: str | None
    region_id: UUID
    name: str
    category: str
    address: str | None
    latitude: Decimal | None
    longitude: Decimal | None
    description: str | None
    synced_at: datetime | None


class PlaceImageRead(OrmSchema):
    id: UUID
    place_id: UUID
    image_url: str
    license_type: str
    credit: str
    sort_order: int


class TripRead(OrmSchema):
    id: UUID
    owner_id: UUID
    region_id: UUID
    title: str
    start_date: date
    end_date: date
    travelers_count: int = Field(ge=1, le=100)
    version: int = Field(ge=1)
    created_at: datetime
    updated_at: datetime


class TripItemRead(OrmSchema):
    id: UUID
    trip_id: UUID
    place_id: UUID | None
    visit_date: date
    sort_order: int = Field(ge=0)
    start_time: time | None
    duration_min: int | None = Field(default=None, gt=0)
    memo: str | None
    manual_place_name: str | None
    manual_address: str | None
    manual_latitude: Decimal | None
    manual_longitude: Decimal | None
    snapshot_name: str
    snapshot_address: str | None
    snapshot_latitude: Decimal | None
    snapshot_longitude: Decimal | None


class FavoriteRead(OrmSchema):
    user_id: UUID
    place_id: UUID
    created_at: datetime


class ShareLinkRead(OrmSchema):
    id: UUID
    trip_id: UUID
    created_at: datetime
    expires_at: datetime | None
    revoked_at: datetime | None
