import hashlib
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.core.auth import get_current_user_id
from app.db.base import Base
from app.db.models import Place, PlaceImage, Region, ShareLink
from app.db.session import get_db
from app.main import app


def test_share_lifecycle_and_public_privacy():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    owner, other = uuid4(), uuid4()
    with Session(engine) as db:
        place = Place(
            region=Region(slug="jeju", name="제주", legal_region_code="50"),
            external_content_id="123",
            name="성산일출봉",
            category="자연",
            address="제주 서귀포",
            latitude=33.458,
            longitude=126.942,
        )
        place.images.append(
            PlaceImage(
                image_url="https://example.test/photo.jpg",
                license_type="CC BY",
                credit="사진 제공",
                sort_order=0,
            )
        )
        db.add(place)
        db.commit()
        place_id = str(place.id)

    def db_override():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_db] = db_override
    app.dependency_overrides[get_current_user_id] = lambda: owner
    try:
        client = TestClient(app)
        root = "/api/v1/me/trips"
        trip = client.post(
            root, json={"title": "제주 여행", "start_date": "2026-03-10", "end_date": "2026-03-11"}
        ).json()
        path = f"{root}/{trip['id']}"
        assert trip["shared"] is False
        assert client.get(f"{path}/share").json() == {"active": False}
        assert (
            client.post("/api/v1/shared-trips/lookup", json={"token": "x" * 43}).status_code == 404
        )
        assert (
            client.post(
                f"{path}/items", json={"place_id": place_id, "visit_date": "2026-03-10"}
            ).status_code
            == 201
        )
        app.dependency_overrides[get_current_user_id] = lambda: other
        assert client.post(f"{path}/share").status_code == 404
        assert client.get(f"{path}/share").status_code == 404
        assert client.delete(f"{path}/share").status_code == 404
        assert client.post(f"{path}/share/regenerate").status_code == 404
        app.dependency_overrides[get_current_user_id] = lambda: owner
        created = client.post(f"{path}/share")
        assert created.status_code == 201
        token = created.json()["token"]
        assert len(token) == 43
        assert client.post(f"{path}/share").status_code == 409
        assert client.get(f"{path}/share").json() == {"active": True}
        with Session(engine) as db:
            link = db.scalar(select(ShareLink))
            assert link.token_hash == hashlib.sha256(token.encode()).hexdigest()
            assert token not in link.token_hash
        public = client.post("/api/v1/shared-trips/lookup", json={"token": token})
        assert public.status_code == 200
        data = public.json()
        assert data["title"] == "제주 여행"
        assert data["items"][0]["name"] == "성산일출봉"
        assert data["items"][0]["image_url"] == "https://example.test/photo.jpg"
        assert "owner_id" not in str(data) and "user_id" not in str(data)
        app.dependency_overrides.pop(get_current_user_id)
        assert client.get(path).status_code == 401
        assert client.get(f"{path}/share").status_code == 401
        assert client.post(f"{path}/share").status_code == 401
        assert client.delete(f"{path}/share").status_code == 401
        assert client.post(f"{path}/share/regenerate").status_code == 401
        assert (
            client.patch(
                path,
                json={"title": "악의적 편집", "start_date": "2026-03-10", "end_date": "2026-03-11"},
            ).status_code
            == 401
        )
        assert client.post("/api/v1/shared-trips/lookup", json={"token": token}).status_code == 200
        app.dependency_overrides[get_current_user_id] = lambda: owner
        new_token = client.post(f"{path}/share/regenerate").json()["token"]
        assert new_token != token
        assert client.post("/api/v1/shared-trips/lookup", json={"token": token}).status_code == 404
        assert (
            client.post("/api/v1/shared-trips/lookup", json={"token": new_token}).status_code == 200
        )
        assert client.delete(f"{path}/share").json() == {"active": False}
        assert (
            client.post("/api/v1/shared-trips/lookup", json={"token": new_token}).status_code == 404
        )
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
