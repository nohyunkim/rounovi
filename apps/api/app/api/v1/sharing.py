"""Owner-managed, revocable capability links for public read-only itineraries."""

import hashlib
import re
import secrets
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.api.v1.trips import owned_trip
from app.core.auth import get_current_user_id
from app.db.models import Place, PlaceImage, ShareLink, Trip, TripItem
from app.db.session import get_db

owner_router = APIRouter(prefix="/me/trips", tags=["sharing"])
public_router = APIRouter(prefix="/shared-trips", tags=["sharing"])
TOKEN_PATTERN = re.compile(r"^[A-Za-z0-9_-]{43}$")


class ShareStatus(BaseModel):
    active: bool


class CreatedShare(ShareStatus):
    token: str


class PublicLookup(BaseModel):
    token: str


class PublicItem(BaseModel):
    id: UUID
    visit_date: str
    sort_order: int
    name: str
    address: str | None
    latitude: float | None
    longitude: float | None
    category: str | None
    description: str | None
    image_url: str | None
    image_credit: str | None


class PublicTrip(BaseModel):
    title: str
    start_date: str
    end_date: str
    items: list[PublicItem]


def active_link(db: Session, trip_id: UUID) -> ShareLink | None:
    now = datetime.now(timezone.utc)
    return db.scalar(
        select(ShareLink)
        .where(
            ShareLink.trip_id == trip_id,
            ShareLink.revoked_at.is_(None),
            (ShareLink.expires_at.is_(None) | (ShareLink.expires_at > now)),
        )
        .order_by(ShareLink.created_at.desc())
        .limit(1)
    )


@owner_router.get("/{trip_id}/share", response_model=ShareStatus)
def share_status(
    trip_id: UUID, user_id: UUID = Depends(get_current_user_id), db: Session = Depends(get_db)
) -> ShareStatus:
    owned_trip(db, trip_id, user_id)
    return ShareStatus(active=active_link(db, trip_id) is not None)


@owner_router.post("/{trip_id}/share", response_model=CreatedShare, status_code=201)
def create_share(
    trip_id: UUID,
    response: Response,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> CreatedShare:
    response.headers["Cache-Control"] = "no-store"
    owned_trip(db, trip_id, user_id, lock=True)
    if active_link(db, trip_id):
        raise HTTPException(409, "Already shared; revoke or regenerate the link")
    token = secrets.token_urlsafe(32)
    db.add(ShareLink(trip_id=trip_id, token_hash=hashlib.sha256(token.encode()).hexdigest()))
    db.commit()
    return CreatedShare(active=True, token=token)


@owner_router.delete("/{trip_id}/share", response_model=ShareStatus)
def revoke_share(
    trip_id: UUID, user_id: UUID = Depends(get_current_user_id), db: Session = Depends(get_db)
) -> ShareStatus:
    owned_trip(db, trip_id, user_id, lock=True)
    db.execute(
        update(ShareLink)
        .where(ShareLink.trip_id == trip_id, ShareLink.revoked_at.is_(None))
        .values(revoked_at=datetime.now(timezone.utc))
    )
    db.commit()
    return ShareStatus(active=False)


@owner_router.post("/{trip_id}/share/regenerate", response_model=CreatedShare)
def regenerate_share(
    trip_id: UUID,
    response: Response,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> CreatedShare:
    response.headers["Cache-Control"] = "no-store"
    owned_trip(db, trip_id, user_id, lock=True)
    db.execute(
        update(ShareLink)
        .where(ShareLink.trip_id == trip_id, ShareLink.revoked_at.is_(None))
        .values(revoked_at=datetime.now(timezone.utc))
    )
    token = secrets.token_urlsafe(32)
    db.add(ShareLink(trip_id=trip_id, token_hash=hashlib.sha256(token.encode()).hexdigest()))
    db.commit()
    return CreatedShare(active=True, token=token)


@public_router.post("/lookup", response_model=PublicTrip)
def lookup_share(
    payload: PublicLookup, response: Response, db: Session = Depends(get_db)
) -> PublicTrip:
    # Keep the capability out of API URLs and access logs. All failures share one response.
    response.headers["Cache-Control"] = "no-store"
    if not TOKEN_PATTERN.fullmatch(payload.token):
        raise HTTPException(404, "Shared trip not found", headers={"Cache-Control": "no-store"})
    token_hash = hashlib.sha256(payload.token.encode()).hexdigest()
    now = datetime.now(timezone.utc)
    link = db.scalar(
        select(ShareLink).where(
            ShareLink.token_hash == token_hash,
            ShareLink.revoked_at.is_(None),
            (ShareLink.expires_at.is_(None) | (ShareLink.expires_at > now)),
        )
    )
    if link is None:
        raise HTTPException(404, "Shared trip not found", headers={"Cache-Control": "no-store"})
    trip = db.get(Trip, link.trip_id)
    if trip is None:
        raise HTTPException(404, "Shared trip not found", headers={"Cache-Control": "no-store"})
    rows = db.execute(
        select(TripItem, Place)
        .outerjoin(Place, TripItem.place_id == Place.id)
        .where(TripItem.trip_id == trip.id)
        .order_by(TripItem.visit_date, TripItem.sort_order)
    ).all()
    images = {}
    place_ids = {place.id for _, place in rows if place is not None}
    if place_ids:
        for image in db.scalars(
            select(PlaceImage)
            .where(PlaceImage.place_id.in_(place_ids))
            .order_by(PlaceImage.sort_order)
        ):
            images.setdefault(image.place_id, image)
    return PublicTrip(
        title=trip.title,
        start_date=trip.start_date.isoformat(),
        end_date=trip.end_date.isoformat(),
        items=[
            PublicItem(
                id=item.id,
                visit_date=item.visit_date.isoformat(),
                sort_order=item.sort_order,
                name=item.snapshot_name,
                address=item.snapshot_address,
                latitude=float(item.snapshot_latitude)
                if item.snapshot_latitude is not None
                else None,
                longitude=float(item.snapshot_longitude)
                if item.snapshot_longitude is not None
                else None,
                category=place.category if place else None,
                description=place.description if place else None,
                image_url=images[place.id].image_url if place and place.id in images else None,
                image_credit=images[place.id].credit if place and place.id in images else None,
            )
            for item, place in rows
        ],
    )
