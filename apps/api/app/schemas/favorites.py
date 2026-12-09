from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class FavoriteRead(BaseModel):
    place_id: UUID
    external_content_id: str
    name: str
    category: str
    address: str | None
    created_at: datetime
