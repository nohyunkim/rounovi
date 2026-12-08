"""Best-effort, on-demand storage of viewed TourAPI places only."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.db.models import Place as DbPlace
from app.db.models import PlaceImage as DbPlaceImage
from app.db.models import Region as DbRegion
from app.db.session import DatabaseNotConfigured, get_engine
from app.schemas.catalog import Place, Region


def store_viewed_place(place: Place, region: Region | None) -> UUID | None:
    if region is None:
        return None
    try:
        engine = get_engine()
    except (DatabaseNotConfigured, SQLAlchemyError, ValueError):
        return None
    try:
        with Session(engine) as session, session.begin():
            legal_code = region.legal_region_code + (region.signgu_code or "")
            session.execute(
                insert(DbRegion)
                .values(
                    id=uuid4(), slug=region.slug, name=region.name, legal_region_code=legal_code
                )
                .on_conflict_do_nothing(index_elements=["slug"])
            )
            region_id = session.scalar(select(DbRegion.id).where(DbRegion.slug == region.slug))
            place_id = uuid4()
            statement = insert(DbPlace).values(
                id=place_id,
                external_content_id=place.content_id,
                region_id=region_id,
                name=place.name,
                category=place.category or "unknown",
                address=place.address,
                latitude=place.latitude,
                longitude=place.longitude,
                description=place.description,
                synced_at=datetime.now(timezone.utc),
            )
            statement = statement.on_conflict_do_update(
                index_elements=["external_content_id"],
                set_={
                    "name": statement.excluded.name,
                    "category": statement.excluded.category,
                    "address": statement.excluded.address,
                    "latitude": statement.excluded.latitude,
                    "longitude": statement.excluded.longitude,
                    "description": statement.excluded.description,
                    "synced_at": statement.excluded.synced_at,
                },
            ).returning(DbPlace.id)
            saved_id = session.scalar(statement)
            if place.image:
                image = insert(DbPlaceImage).values(
                    id=uuid4(),
                    place_id=saved_id,
                    image_url=place.image.url,
                    license_type=place.image.license_type,
                    credit=place.image.credit,
                    sort_order=0,
                )
                session.execute(
                    image.on_conflict_do_update(
                        index_elements=["place_id", "sort_order"],
                        set_={
                            "image_url": image.excluded.image_url,
                            "license_type": image.excluded.license_type,
                            "credit": image.excluded.credit,
                        },
                    )
                )
            return saved_id
    except SQLAlchemyError:
        # Live public read remains available if optional local persistence fails.
        return None
