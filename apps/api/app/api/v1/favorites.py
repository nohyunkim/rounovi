from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.auth import get_current_user_id
from app.db.models import Favorite, Place
from app.db.session import get_db
from app.schemas.favorites import FavoriteRead

router = APIRouter(prefix="/me/favorites", tags=["favorites"])


@router.get("", response_model=list[FavoriteRead])
def list_my_favorites(
    user_id: UUID = Depends(get_current_user_id), db: Session = Depends(get_db)
) -> list[FavoriteRead]:
    rows = db.execute(
        select(Favorite, Place)
        .join(Place, Place.id == Favorite.place_id)
        .where(Favorite.user_id == user_id)
        .order_by(Favorite.created_at.desc())
    ).all()
    return [
        FavoriteRead(
            place_id=favorite.place_id,
            external_content_id=place.external_content_id or "",
            name=place.name,
            category=place.category,
            address=place.address,
            created_at=favorite.created_at or datetime.now(timezone.utc),
        )
        for favorite, place in rows
    ]


@router.put("/{place_id}", response_model=FavoriteRead, status_code=status.HTTP_200_OK)
def add_favorite(
    place_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> FavoriteRead:
    place = db.get(Place, place_id)
    if place is None:
        raise HTTPException(status_code=404, detail="Place not found")
    try:
        db.execute(
            insert(Favorite)
            .values(user_id=user_id, place_id=place_id)
            .on_conflict_do_nothing(index_elements=["user_id", "place_id"])
        )
        db.commit()
        favorite = db.get(Favorite, (user_id, place_id))
        return FavoriteRead(
            place_id=place.id,
            external_content_id=place.external_content_id or "",
            name=place.name,
            category=place.category,
            address=place.address,
            created_at=(favorite.created_at if favorite else None) or datetime.now(timezone.utc),
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=503, detail="Favorite service unavailable") from None


@router.delete("/{place_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_favorite(
    place_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> None:
    try:
        db.execute(
            Favorite.__table__.delete().where(
                Favorite.user_id == user_id, Favorite.place_id == place_id
            )
        )
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=503, detail="Favorite service unavailable") from None
