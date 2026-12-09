"""Trip persistence on an explicitly verified isolated PostgreSQL connection."""

from datetime import date
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.api.v1.trips import (
    ItemInput,
    OrderInput,
    TripInput,
    add_item,
    create_trip,
    delete_item,
    get_trip,
    list_trips,
    save_order,
    update_trip,
)
from app.db.models import Place, Region, Trip


def test_postgres_trip_lifecycle(isolated_postgres):
    engine = isolated_postgres.engine
    isolated_postgres.upgrade()
    owner, other = uuid4(), uuid4()
    with Session(engine) as db:
        region = Region(slug="jeju", name="Jeju", legal_region_code="50")
        first = Place(
            region=region, name="성산일출봉", category="nature", external_content_id="123"
        )
        second = Place(region=region, name="우도", category="nature", external_content_id="124")
        db.add_all([first, second])
        db.commit()
        region_id, first_id, second_id = region.id, first.id, second.id
        trip_id = create_trip(
            TripInput(title="제주 여행", start_date=date(2026, 3, 10), end_date=date(2026, 3, 12)),
            owner,
            db,
        )["id"]
        assert len(list_trips(owner, db)) == 1
        assert list_trips(other, db) == []
        with pytest.raises(HTTPException) as denied:
            get_trip(trip_id, other, db)
        assert denied.value.status_code == 404
        for place_id in (first_id, second_id):
            add_item(trip_id, ItemInput(place_id=place_id, visit_date=date(2026, 3, 10)), owner, db)
        items = get_trip(trip_id, owner, db)["items"]
        assert [item["sort_order"] for item in items] == [0, 1]
        save_order(
            trip_id,
            OrderInput(visit_date=date(2026, 3, 10), item_ids=[items[1]["id"], items[0]["id"]]),
            owner,
            db,
        )
        assert get_trip(trip_id, owner, db)["items"][0]["name"] == "우도"
        delete_item(trip_id, items[0]["id"], owner, db)
        assert get_trip(trip_id, owner, db)["items"][0]["sort_order"] == 0
        assert (
            update_trip(
                trip_id,
                TripInput(
                    title="수정된 여행", start_date=date(2026, 3, 10), end_date=date(2026, 3, 12)
                ),
                owner,
                db,
            )["title"]
            == "수정된 여행"
        )
        # Clean only rows created by this test. If an assertion fails, leave the
        # isolated DB intact rather than executing destructive cleanup on an error path.
        db.execute(delete(Trip).where(Trip.id == trip_id))
        db.execute(delete(Place).where(Place.id.in_([first_id, second_id])))
        db.execute(delete(Region).where(Region.id == region_id))
        db.commit()
    isolated_postgres.downgrade()
