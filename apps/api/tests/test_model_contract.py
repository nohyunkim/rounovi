from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import inspect

from app.db.base import Base
from app.db.models import Favorite, Place, PlaceImage, Region, ShareLink, Trip, TripItem
from app.schemas.data import RegionRead, ShareLinkRead


def test_model_tables_and_delete_policies() -> None:
    assert set(Base.metadata.tables) == {
        "regions",
        "places",
        "place_images",
        "trips",
        "trip_items",
        "favorites",
        "share_links",
    }
    policies = {
        (table.name, fk.parent.name): fk.ondelete
        for table in Base.metadata.tables.values()
        for fk in table.foreign_keys
    }
    assert policies == {
        ("places", "region_id"): "RESTRICT",
        ("place_images", "place_id"): "CASCADE",
        ("trips", "region_id"): "RESTRICT",
        ("trip_items", "trip_id"): "CASCADE",
        ("trip_items", "place_id"): "SET NULL",
        ("favorites", "place_id"): "CASCADE",
        ("share_links", "trip_id"): "CASCADE",
    }
    assert not Trip.__table__.c.owner_id.foreign_keys
    assert not Favorite.__table__.c.user_id.foreign_keys
    assert {rel.key for rel in inspect(Trip).relationships} == {"region", "items", "share_links"}
    assert {rel.key for rel in inspect(Place).relationships} == {
        "region",
        "images",
        "favorites",
        "trip_items",
    }
    assert Region.__table__.primary_key and PlaceImage.__table__.primary_key
    assert TripItem.__table__.primary_key and ShareLink.__table__.primary_key


def test_read_schemas_do_not_expose_share_token_hash() -> None:
    region = Region(id=uuid4(), slug="jeju", name="제주도", legal_region_code="50")
    assert RegionRead.model_validate(region).slug == "jeju"

    link = ShareLink(
        id=uuid4(),
        trip_id=uuid4(),
        token_hash="a" * 64,
        created_at=datetime.now(timezone.utc),
    )
    assert "token_hash" not in ShareLinkRead.model_validate(link).model_dump()
