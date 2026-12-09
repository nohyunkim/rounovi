from datetime import date, datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import delete, insert, inspect, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.v1.favorites import add_favorite, list_my_favorites, remove_favorite
from app.db.models import Favorite, Place, PlaceImage, Region, ShareLink, Trip, TripItem
from app.services.catalog import REGIONS, place_from_raw
from app.services.place_store import store_viewed_place

TABLES = {"regions", "places", "place_images", "trips", "trip_items", "favorites", "share_links"}


def test_postgres_migrations_relationships_and_constraints(isolated_postgres, monkeypatch) -> None:
    engine = isolated_postgres.engine
    monkeypatch.setattr("app.services.place_store.get_engine", lambda: engine)
    isolated_postgres.upgrade()
    assert TABLES <= set(inspect(engine).get_table_names())
    assert {fk["options"]["ondelete"] for fk in inspect(engine).get_foreign_keys("trip_items")} == {
        "CASCADE",
        "SET NULL",
    }

    owner_id = uuid4()
    with Session(engine) as session:
        region = Region(slug="jeju", name="제주도", legal_region_code="50")
        place = Place(
            region=region,
            external_content_id="123",
            name="성산일출봉",
            category="자연",
            latitude=33.458000,
            longitude=126.942000,
        )
        place.images.append(
            PlaceImage(
                image_url="https://example.test/photo.jpg",
                license_type="CC BY 4.0",
                credit="Example",
                sort_order=0,
            )
        )
        trip = Trip(
            owner_id=owner_id,
            region=region,
            title="제주 여행",
            start_date=date(2026, 3, 10),
            end_date=date(2026, 3, 13),
            travelers_count=2,
            version=1,
        )
        trip.items.append(
            TripItem(
                place=place,
                visit_date=date(2026, 3, 10),
                sort_order=0,
                snapshot_name="성산일출봉",
            )
        )
        trip.share_links.append(ShareLink(token_hash="a" * 64))
        session.add_all([region, trip, Favorite(user_id=owner_id, place=place)])
        session.commit()
        region_id, place_id, trip_id = region.id, place.id, trip.id
        item_id = trip.items[0].id
        assert session.get(Place, place_id).region.id == region_id
        assert len(session.get(Trip, trip_id).items) == 1

        # Favorites always use the server-validated owner UUID. Repeated PUT
        # and DELETE remain idempotent, and another owner's rows stay hidden.
        assert add_favorite(place_id, owner_id, session).place_id == place_id
        assert add_favorite(place_id, owner_id, session).place_id == place_id
        assert len(list_my_favorites(owner_id, session)) == 1
        other_owner = uuid4()
        assert list_my_favorites(other_owner, session) == []
        remove_favorite(place_id, other_owner, session)
        assert len(list_my_favorites(owner_id, session)) == 1
        remove_favorite(place_id, owner_id, session)
        remove_favorite(place_id, owner_id, session)
        assert list_my_favorites(owner_id, session) == []
        assert add_favorite(place_id, owner_id, session).place_id == place_id
        with pytest.raises(HTTPException) as missing_place:
            add_favorite(uuid4(), owner_id, session)
        assert missing_place.value.status_code == 404

    viewed = place_from_raw({"contentid": "123", "title": "성산일출봉", "lclsSystm1": "NA"})
    assert viewed is not None
    assert store_viewed_place(viewed, REGIONS["jeju"]) == place_id
    assert store_viewed_place(viewed, REGIONS["jeju"]) == place_id
    with Session(engine) as session:
        assert (
            len(session.scalars(select(Place).where(Place.external_content_id == "123")).all()) == 1
        )

    with pytest.raises(IntegrityError), engine.begin() as connection:
        connection.execute(insert(Favorite).values(user_id=owner_id, place_id=place_id))

    for invalid_sort in (0, -1):
        with pytest.raises(IntegrityError), engine.begin() as connection:
            connection.execute(
                insert(TripItem).values(
                    id=uuid4(),
                    trip_id=trip_id,
                    visit_date=date(2026, 3, 10),
                    sort_order=invalid_sort,
                    snapshot_name="중복 또는 음수 순서",
                )
            )

    with pytest.raises(IntegrityError), engine.begin() as connection:
        connection.execute(
            insert(PlaceImage).values(
                id=uuid4(),
                place_id=place_id,
                image_url="https://example.test/duplicate.jpg",
                license_type="CC BY 4.0",
                credit="Example",
                sort_order=0,
            )
        )

    valid_trip = {
        "owner_id": owner_id,
        "region_id": region_id,
        "title": "제약 확인",
        "start_date": date(2026, 3, 10),
        "end_date": date(2026, 3, 13),
        "travelers_count": 1,
        "version": 1,
    }
    for invalid in (
        {"start_date": date(2026, 3, 14)},
        {"travelers_count": 0},
        {"version": 0},
    ):
        with pytest.raises(IntegrityError), engine.begin() as connection:
            connection.execute(insert(Trip).values(id=uuid4(), **(valid_trip | invalid)))

    with pytest.raises(IntegrityError), engine.begin() as connection:
        connection.execute(
            insert(Place).values(
                id=uuid4(),
                region_id=region_id,
                name="잘못된 좌표",
                category="자연",
                latitude=91,
                longitude=126,
            )
        )

    with pytest.raises(IntegrityError), engine.begin() as connection:
        connection.execute(delete(Region).where(Region.id == region_id))

    with pytest.raises(IntegrityError), engine.begin() as connection:
        now = datetime.now(timezone.utc)
        connection.execute(
            insert(ShareLink).values(
                id=uuid4(),
                trip_id=trip_id,
                token_hash="b" * 64,
                created_at=now,
                expires_at=now - timedelta(hours=1),
            )
        )

    with engine.begin() as connection:
        connection.execute(delete(Place).where(Place.id == place_id))
        item = connection.execute(
            select(TripItem.place_id, TripItem.snapshot_name).where(TripItem.id == item_id)
        ).one()
        assert item.place_id is None
        assert item.snapshot_name == "성산일출봉"
        assert connection.execute(select(PlaceImage.id)).first() is None
        assert connection.execute(select(Favorite.user_id)).first() is None

    with engine.begin() as connection:
        connection.execute(delete(Trip).where(Trip.id == trip_id))
        assert connection.execute(select(TripItem.id)).first() is None
        assert connection.execute(select(ShareLink.id)).first() is None
        connection.execute(delete(Region).where(Region.id == region_id))

    isolated_postgres.downgrade()
    assert not (set(inspect(engine).get_table_names()) & TABLES)
