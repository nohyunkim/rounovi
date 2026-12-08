from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class Region(BaseModel):
    slug: str
    name: str
    legal_region_code: str
    signgu_code: str | None
    introduction: str


class CodeItem(BaseModel):
    code: str
    name: str


class PlaceImage(BaseModel):
    url: str
    license_type: str
    credit: str


class Place(BaseModel):
    content_id: str
    name: str
    category: str
    category_name: str | None
    address: str | None
    latitude: float | None
    longitude: float | None
    description: str | None
    image: PlaceImage | None
    source: str
    content_type_id: str | None
    usage: dict[str, str] | None
    db_id: UUID | None


class PlacePage(BaseModel):
    items: list[Place]
    total: int = Field(ge=0)
    page: int = Field(ge=1)
    page_size: int = Field(ge=1)


class Event(BaseModel):
    content_id: str
    name: str
    category: str
    category_name: str | None
    address: str | None
    latitude: float | None
    longitude: float | None
    image: PlaceImage | None
    source: str
    content_type_id: str | None
    start_date: date
    end_date: date
    status: Literal["ongoing", "upcoming"]


class EventPage(BaseModel):
    items: list[Event]
    total: int = Field(ge=0)
    page: int = Field(ge=1)
    page_size: int = Field(ge=1)
