from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class OrmSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class RegionRead(OrmSchema):
    id: UUID
    slug: str
    name: str
    legal_region_code: str


class ShareLinkRead(OrmSchema):
    id: UUID
    trip_id: UUID
    created_at: datetime
    expires_at: datetime | None
    revoked_at: datetime | None
