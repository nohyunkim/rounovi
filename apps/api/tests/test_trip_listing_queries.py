"""Count listing queries against an in-memory database; never touch configured DB URLs."""

from datetime import date, datetime, timedelta, timezone
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.core.auth import get_current_user_id
from app.db.base import Base
from app.db.models import Place, Region, ShareLink, Trip, TripItem
from app.db.session import get_db
from app.main import app


def test_listing_query_count_contract_and_owner_isolation():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    owner, other = uuid4(), uuid4()
    now = datetime.now(timezone.utc)
    with Session(engine) as db:
        place = Place(
            region=Region(slug="jeju", name="제주", legal_region_code="50"),
            external_content_id="123", name="성산일출봉", category="NA",
        )
        db.add(place)
        db.flush()
        trips = [
            Trip(
                owner_id=owner, title=f"여행 {index}", start_date=date(2026, 3, 10),
                end_date=date(2026, 3, 11), travelers_count=1, version=1,
                created_at=now + timedelta(minutes=index),
            )
            for index in range(3)
        ]
        hidden = Trip(
            owner_id=other, title="다른 사용자 여행", start_date=date(2026, 3, 10),
            end_date=date(2026, 3, 11), travelers_count=1, version=1,
        )
        db.add_all([*trips, hidden])
        db.flush()
        db.add_all([
            TripItem(
                trip_id=trips[0].id, place_id=place.id, visit_date=date(2026, 3, 10),
                sort_order=1, snapshot_name="두 번째 장소",
            ),
            TripItem(
                trip_id=trips[0].id, place_id=place.id, visit_date=date(2026, 3, 10),
                sort_order=0, snapshot_name="첫 번째 장소",
            ),
            TripItem(
                trip_id=hidden.id, place_id=place.id, visit_date=date(2026, 3, 10),
                sort_order=0, snapshot_name="비공개 장소",
            ),
            ShareLink(trip_id=trips[0].id, token_hash="a" * 64),
            ShareLink(
                trip_id=trips[1].id, token_hash="b" * 64,
                created_at=now - timedelta(days=2), expires_at=now - timedelta(days=1),
            ),
            ShareLink(trip_id=hidden.id, token_hash="c" * 64),
        ])
        db.commit()

    visible = []

    def user_override():
        return visible[0]

    def db_override():
        with Session(engine) as db:
            yield db

    def count_selects(client):
        statements = []

        def record(_conn, _cursor, statement, _parameters, _context, _executemany):
            if statement.lstrip().upper().startswith("SELECT"):
                statements.append(statement)

        event.listen(engine, "before_cursor_execute", record)
        try:
            response = client.get("/api/v1/me/trips")
            assert response.status_code == 200
            return response.json(), len(statements)
        finally:
            event.remove(engine, "before_cursor_execute", record)

    app.dependency_overrides[get_db] = db_override
    app.dependency_overrides[get_current_user_id] = user_override
    try:
        client = TestClient(app)
        visible[:] = [uuid4()]
        empty, empty_queries = count_selects(client)
        assert empty == []
        assert empty_queries == 1

        visible[:] = [owner]
        all_trips, many_queries = count_selects(client)
        assert many_queries == 3
        assert [trip["title"] for trip in all_trips] == ["여행 2", "여행 1", "여행 0"]
        assert [trip["shared"] for trip in all_trips] == [False, False, True]
        assert [item["name"] for item in all_trips[2]["items"]] == ["첫 번째 장소", "두 번째 장소"]
        assert all_trips[2]["items"][0]["external_content_id"] == "123"
        assert set(all_trips[2]) == {
            "id", "title", "start_date", "end_date", "version", "shared", "items",
        }
        assert all("비공개" not in str(trip) for trip in all_trips)

        visible[:] = [other]
        other_trips, one_queries = count_selects(client)
        assert one_queries == 3
        assert [trip["title"] for trip in other_trips] == ["다른 사용자 여행"]
        assert other_trips[0]["shared"] is True
        assert other_trips[0]["items"][0]["name"] == "비공개 장소"
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
