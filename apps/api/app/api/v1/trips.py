"""Authenticated itinerary editing with per-trip serialized writes."""

from datetime import date, datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import get_current_user_id
from app.db.models import Place, ShareLink, Trip, TripItem
from app.db.session import get_db

router = APIRouter(prefix="/me/trips", tags=["trips"])


class TripInput(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    start_date: date
    end_date: date

    @model_validator(mode="after")
    def valid_dates(self):
        self.title = self.title.strip()
        if not self.title or self.start_date > self.end_date:
            raise ValueError("Invalid trip title or date range")
        if (self.end_date - self.start_date).days > 60:
            raise ValueError("A trip can be at most 61 days")
        return self


class ItemInput(BaseModel):
    place_id: UUID
    visit_date: date


class OrderInput(BaseModel):
    visit_date: date
    item_ids: list[UUID]


def owned_trip(db: Session, trip_id: UUID, owner_id: UUID, *, lock: bool = False) -> Trip:
    statement = select(Trip).where(Trip.id == trip_id, Trip.owner_id == owner_id)
    if lock:
        statement = statement.with_for_update()
    trip = db.scalar(statement)
    if trip is None:
        raise HTTPException(404, "Trip not found")
    return trip


def serialize_trip(db: Session, trip: Trip) -> dict:
    rows = db.execute(
        select(TripItem, Place)
        .outerjoin(Place, TripItem.place_id == Place.id)
        .where(TripItem.trip_id == trip.id)
        .order_by(TripItem.visit_date, TripItem.sort_order)
    ).all()
    shared = db.scalar(
        select(ShareLink.id)
        .where(
            ShareLink.trip_id == trip.id,
            ShareLink.revoked_at.is_(None),
            (ShareLink.expires_at.is_(None) | (ShareLink.expires_at > datetime.now(timezone.utc))),
        )
        .limit(1)
    ) is not None
    return trip_payload(trip, rows, shared)


def trip_payload(trip: Trip, rows: list[tuple[TripItem, Place | None]], shared: bool) -> dict:
    return {
        "id": trip.id,
        "title": trip.title,
        "start_date": trip.start_date,
        "end_date": trip.end_date,
        "version": trip.version,
        "shared": shared,
        "items": [
            {
                "id": item.id,
                "place_id": item.place_id,
                "visit_date": item.visit_date,
                "sort_order": item.sort_order,
                "name": item.snapshot_name,
                "address": item.snapshot_address,
                "latitude": item.snapshot_latitude,
                "longitude": item.snapshot_longitude,
                "external_content_id": place.external_content_id if place else None,
                "category": place.category if place else None,
                "description": place.description if place else None,
            }
            for item, place in rows
        ],
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_trip(
    payload: TripInput, user_id: UUID = Depends(get_current_user_id), db: Session = Depends(get_db)
) -> dict:
    trip = Trip(
        owner_id=user_id,
        title=payload.title,
        start_date=payload.start_date,
        end_date=payload.end_date,
        travelers_count=1,
        version=1,
    )
    db.add(trip)
    db.commit()
    return serialize_trip(db, trip)


@router.get("")
def list_trips(
    user_id: UUID = Depends(get_current_user_id), db: Session = Depends(get_db)
) -> list[dict]:
    trips = db.scalars(
        select(Trip).where(Trip.owner_id == user_id).order_by(Trip.created_at.desc())
    ).all()
    if not trips:
        return []
    ids = [trip.id for trip in trips]
    item_rows = db.execute(
        select(TripItem, Place)
        .join(Trip, TripItem.trip_id == Trip.id)
        .outerjoin(Place, TripItem.place_id == Place.id)
        .where(Trip.owner_id == user_id, Trip.id.in_(ids))
        .order_by(TripItem.trip_id, TripItem.visit_date, TripItem.sort_order)
    ).all()
    items_by_trip: dict[UUID, list[tuple[TripItem, Place | None]]] = {
        trip_id: [] for trip_id in ids
    }
    for item, place in item_rows:
        items_by_trip[item.trip_id].append((item, place))
    now = datetime.now(timezone.utc)
    shared_ids = set(
        db.scalars(
            select(ShareLink.trip_id)
            .join(Trip, ShareLink.trip_id == Trip.id)
            .where(
                Trip.owner_id == user_id,
                Trip.id.in_(ids),
                ShareLink.revoked_at.is_(None),
                (ShareLink.expires_at.is_(None) | (ShareLink.expires_at > now)),
            )
            .distinct()
        ).all()
    )
    return [trip_payload(trip, items_by_trip[trip.id], trip.id in shared_ids) for trip in trips]


@router.get("/{trip_id}")
def get_trip(
    trip_id: UUID, user_id: UUID = Depends(get_current_user_id), db: Session = Depends(get_db)
) -> dict:
    return serialize_trip(db, owned_trip(db, trip_id, user_id))


@router.patch("/{trip_id}")
def update_trip(
    trip_id: UUID,
    payload: TripInput,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> dict:
    trip = owned_trip(db, trip_id, user_id, lock=True)
    existing = db.scalars(select(TripItem.visit_date).where(TripItem.trip_id == trip_id)).all()
    if any(day < payload.start_date or day > payload.end_date for day in existing):
        raise HTTPException(409, "Remove items outside the new date range first")
    trip.title, trip.start_date, trip.end_date = payload.title, payload.start_date, payload.end_date
    trip.version += 1
    db.commit()
    return serialize_trip(db, trip)


@router.post("/{trip_id}/items", status_code=status.HTTP_201_CREATED)
def add_item(
    trip_id: UUID,
    payload: ItemInput,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> dict:
    trip = owned_trip(db, trip_id, user_id, lock=True)
    if not trip.start_date <= payload.visit_date <= trip.end_date:
        raise HTTPException(422, "Visit date outside trip")
    place = db.get(Place, payload.place_id)
    if place is None:
        raise HTTPException(404, "Place not found")
    day_items = db.scalars(
        select(TripItem)
        .where(TripItem.trip_id == trip_id, TripItem.visit_date == payload.visit_date)
        .order_by(TripItem.sort_order)
    ).all()
    if any(item.place_id == place.id for item in day_items):
        raise HTTPException(409, "Place already added to this date")
    db.add(
        TripItem(
            trip_id=trip_id,
            place_id=place.id,
            visit_date=payload.visit_date,
            sort_order=len(day_items),
            snapshot_name=place.name,
            snapshot_address=place.address,
            snapshot_latitude=place.latitude,
            snapshot_longitude=place.longitude,
        )
    )
    trip.version += 1
    db.commit()
    return serialize_trip(db, trip)


def renumber(db: Session, items: list[TripItem]) -> None:
    # The existing unique (trip, day, sort) constraint is immediate. Move all rows
    # to unused positive slots before assigning their final positions.
    ceiling = max((item.sort_order for item in items), default=0) + len(items) + 1
    for index, item in enumerate(items):
        item.sort_order = ceiling + index
    db.flush()
    for index, item in enumerate(items):
        item.sort_order = index
    db.flush()


@router.delete("/{trip_id}/items/{item_id}")
def delete_item(
    trip_id: UUID,
    item_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> dict:
    trip = owned_trip(db, trip_id, user_id, lock=True)
    item = db.scalar(select(TripItem).where(TripItem.id == item_id, TripItem.trip_id == trip_id))
    if item is None:
        raise HTTPException(404, "Item not found")
    day = item.visit_date
    db.delete(item)
    db.flush()
    remaining = db.scalars(
        select(TripItem)
        .where(TripItem.trip_id == trip_id, TripItem.visit_date == day)
        .order_by(TripItem.sort_order)
    ).all()
    renumber(db, remaining)
    trip.version += 1
    db.commit()
    return serialize_trip(db, trip)


@router.put("/{trip_id}/items/order")
def save_order(
    trip_id: UUID,
    payload: OrderInput,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> dict:
    trip = owned_trip(db, trip_id, user_id, lock=True)
    if not trip.start_date <= payload.visit_date <= trip.end_date:
        raise HTTPException(422, "Visit date outside trip")
    items = db.scalars(
        select(TripItem)
        .where(TripItem.trip_id == trip_id, TripItem.visit_date == payload.visit_date)
        .order_by(TripItem.sort_order)
    ).all()
    if len(payload.item_ids) != len(items) or set(payload.item_ids) != {item.id for item in items}:
        raise HTTPException(409, "Order does not match current itinerary")
    by_id = {item.id: item for item in items}
    renumber(db, [by_id[item_id] for item_id in payload.item_ids])
    trip.version += 1
    db.commit()
    return serialize_trip(db, trip)
