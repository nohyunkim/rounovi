"""Trip API behavior independent of the optional PostgreSQL service."""

from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.core.auth import get_current_user_id
from app.db.base import Base
from app.db.models import Place, Region
from app.db.session import get_db
from app.main import app


def test_trip_flow_and_owner_isolation():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    owner = uuid4()
    other = uuid4()
    with Session(engine) as db:
        region = Region(slug="jeju", name="Jeju", legal_region_code="50")
        first = Place(
            region=region, external_content_id="123", name="성산일출봉", category="nature"
        )
        second = Place(region=region, external_content_id="124", name="우도", category="nature")
        db.add_all([first, second])
        db.commit()
        first_id, second_id = str(first.id), str(second.id)

    def session_override():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_db] = session_override
    app.dependency_overrides[get_current_user_id] = lambda: owner
    try:
        client = TestClient(app)
        root = "/api/v1/me/trips"
        assert (
            client.post(
                root, json={"title": "Bad", "start_date": "2026-03-12", "end_date": "2026-03-10"}
            ).status_code
            == 422
        )
        response = client.post(
            root, json={"title": "제주 여행", "start_date": "2026-03-10", "end_date": "2026-03-12"}
        )
        assert response.status_code == 201
        trip_id = response.json()["id"]
        path = f"{root}/{trip_id}"
        assert len(client.get(root).json()) == 1
        for place_id in (first_id, second_id):
            assert (
                client.post(
                    f"{path}/items", json={"place_id": place_id, "visit_date": "2026-03-10"}
                ).status_code
                == 201
            )
        assert (
            client.post(
                f"{path}/items", json={"place_id": first_id, "visit_date": "2026-03-10"}
            ).status_code
            == 409
        )
        assert (
            client.post(
                f"{path}/items", json={"place_id": first_id, "visit_date": "2026-03-13"}
            ).status_code
            == 422
        )
        items = client.get(path).json()["items"]
        assert [item["name"] for item in items] == ["성산일출봉", "우도"]
        assert (
            client.put(
                f"{path}/items/order",
                json={"visit_date": "2026-03-10", "item_ids": [items[1]["id"], items[0]["id"]]},
            ).status_code
            == 200
        )
        assert [item["name"] for item in client.get(path).json()["items"]] == ["우도", "성산일출봉"]
        assert (
            client.patch(
                path,
                json={"title": "Changed", "start_date": "2026-03-11", "end_date": "2026-03-12"},
            ).status_code
            == 409
        )
        assert client.delete(f"{path}/items/{items[0]['id']}").status_code == 200
        assert client.get(path).json()["items"][0]["sort_order"] == 0
        assert (
            client.patch(
                path,
                json={"title": "Changed", "start_date": "2026-03-10", "end_date": "2026-03-12"},
            ).json()["title"]
            == "Changed"
        )
        app.dependency_overrides[get_current_user_id] = lambda: other
        assert client.get(root).json() == []
        assert client.get(path).status_code == 404
        assert client.delete(f"{path}/items/{items[1]['id']}").status_code == 404
        assert client.get(f"{root}/{uuid4()}").status_code == 404
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
