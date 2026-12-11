"""HTTP sharing lifecycle against the guarded, disposable PostgreSQL instance."""

import hashlib
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.auth import get_current_user_id
from app.db.models import Place, Region, ShareLink, Trip
from app.db.session import get_db
from app.main import app


def test_postgres_sharing_http(isolated_postgres):
    isolated_postgres.upgrade()
    engine = isolated_postgres.engine
    owner, other = uuid4(), uuid4()
    with Session(engine) as db:
        region = Region(slug="phase6", name="제주", legal_region_code="phase6")
        place = Place(
            region=region,
            name="성산일출봉",
            category="자연",
            address="제주 서귀포시 성산읍",
            latitude=33.458,
            longitude=126.942,
        )
        db.add(place)
        db.commit()
        region_id, place_id = region.id, place.id

    def db_override():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_db] = db_override
    app.dependency_overrides[get_current_user_id] = lambda: owner
    try:
        with TestClient(app) as client:
            root = "/api/v1/me/trips"
            created = client.post(root, json={
                "title": "제주 가족 여행", "start_date": "2026-03-10", "end_date": "2026-03-11"
            })
            assert created.status_code == 201
            trip_id = created.json()["id"]
            path = f"{root}/{trip_id}"
            assert client.post(f"{path}/items", json={
                "place_id": str(place_id), "visit_date": "2026-03-10"
            }).status_code == 201

            app.dependency_overrides[get_current_user_id] = lambda: other
            assert client.post(f"{path}/share").status_code == 404
            app.dependency_overrides[get_current_user_id] = lambda: owner

            barrier = Barrier(2)

            def create_concurrently():
                barrier.wait()
                with TestClient(app) as worker:
                    return worker.post(f"{path}/share")

            with ThreadPoolExecutor(max_workers=2) as pool:
                first = pool.submit(create_concurrently)
                second = pool.submit(create_concurrently)
                results = [first.result(), second.result()]
            assert sorted(result.status_code for result in results) == [201, 409]
            created_share = next(result for result in results if result.status_code == 201)
            assert created_share.headers["cache-control"] == "no-store"
            token = created_share.json()["token"]
            assert len(token) == 43
            with Session(engine) as db:
                links = db.scalars(select(ShareLink).where(ShareLink.trip_id == trip_id)).all()
                assert len(links) == 1
                assert links[0].token_hash == hashlib.sha256(token.encode()).hexdigest()
                assert token not in links[0].token_hash

            lookup = "/api/v1/shared-trips/lookup"
            public = client.post(lookup, json={"token": token})
            assert public.status_code == 200
            assert public.headers["cache-control"] == "no-store"
            body = public.json()
            assert body["title"] == "제주 가족 여행"
            assert [(item["visit_date"], item["name"]) for item in body["items"]] == [
                ("2026-03-10", "성산일출봉")
            ]
            assert set(body) == {"title", "start_date", "end_date", "items"}
            private_keys = ("email", "jwt", "owner_id", "user_id")
            assert not any(key in str(body).lower() for key in private_keys)
            assert client.post(lookup, json={"token": "x" * 43}).status_code == 404

            app.dependency_overrides.pop(get_current_user_id)
            assert client.post(lookup, json={"token": token}).status_code == 200
            for method, url in (("POST", f"{path}/share"), ("DELETE", f"{path}/share"),
                                ("POST", f"{path}/share/regenerate"), ("PATCH", path)):
                assert client.request(method, url).status_code == 401
            app.dependency_overrides[get_current_user_id] = lambda: owner

            assert client.delete(f"{path}/share").status_code == 200
            revoked = client.post(lookup, json={"token": token})
            assert revoked.status_code == 404
            assert revoked.headers["cache-control"] == "no-store"
            replacement = client.post(f"{path}/share/regenerate")
            assert replacement.status_code == 200
            assert replacement.headers["cache-control"] == "no-store"
            new_token = replacement.json()["token"]
            assert new_token != token
            assert client.post(lookup, json={"token": token}).status_code == 404
            assert client.post(lookup, json={"token": new_token}).status_code == 200

        with Session(engine) as db:
            db.execute(delete(Trip).where(Trip.id == trip_id))
            db.execute(delete(Place).where(Place.id == place_id))
            db.execute(delete(Region).where(Region.id == region_id))
            db.commit()
    finally:
        app.dependency_overrides.clear()
    isolated_postgres.downgrade()
