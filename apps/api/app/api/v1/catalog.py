from datetime import date, timedelta
from typing import Literal

from fastapi import APIRouter, HTTPException, Query

from app.schemas.catalog import CodeItem, EventPage, Place, PlaceImage, PlacePage, Region
from app.services.catalog import (
    CATEGORIES,
    REGIONS,
    SORTS,
    event_from_raw,
    licensed_image,
    place_from_raw,
    plain_text,
)
from app.services.place_store import store_viewed_place
from app.services.tour_api import TourApiClient, TourApiError

router = APIRouter(tags=["tourism"])


def _curated_region_for_raw(raw: dict) -> Region | None:
    regn = str(raw.get("lDongRegnCd") or raw.get("ldongregncd") or "")
    signgu = str(raw.get("lDongSignguCd") or raw.get("ldongsigngucd") or "")
    return next(
        (
            region
            for region in REGIONS.values()
            if region.legal_region_code == regn
            and (region.signgu_code is None or region.signgu_code == signgu)
        ),
        None,
    )


async def region_for_raw(raw: dict, client: TourApiClient | None = None) -> Region | None:
    """Resolve place regions from verified TourAPI legal-dong codes.

    Keep existing curated slugs for the four supported landing regions. For every
    other place, require an exact official region + signgu code match before
    creating an on-demand database region; never guess a nearest or parent area.
    """
    curated = _curated_region_for_raw(raw)
    if curated:
        return curated

    regn = str(raw.get("lDongRegnCd") or raw.get("ldongregncd") or "")
    signgu = str(raw.get("lDongSignguCd") or raw.get("ldongsigngucd") or "")
    if not regn.isdigit() or not signgu.isdigit():
        return None

    code_page = await (client or TourApiClient()).fetch(
        "ldongCode2", lDongListYn="Y", pageNo=1, numOfRows=1000
    )
    match = next(
        (
            item
            for item in code_page.items
            if str(item.get("lDongRegnCd", "")) == regn
            and str(item.get("lDongSignguCd", "")) == signgu
            and item.get("lDongRegnNm")
            and item.get("lDongSignguNm")
        ),
        None,
    )
    if not match:
        return None
    return Region(
        slug=f"tourapi-{regn}-{signgu}",
        name=f"{match['lDongRegnNm']} {match['lDongSignguNm']}",
        legal_region_code=regn,
        signgu_code=signgu,
        introduction="",
    )


@router.get("/regions", response_model=list[Region])
def regions() -> list[Region]:
    return list(REGIONS.values())


@router.get("/regions/codes", response_model=list[CodeItem])
async def region_codes() -> list[CodeItem]:
    page = await TourApiClient().fetch("ldongCode2", lDongListYn="Y", numOfRows=1000, pageNo=1)
    return [
        CodeItem(
            code=f"{item['lDongRegnCd']}{item['lDongSignguCd']}",
            name=f"{item['lDongRegnNm']} {item['lDongSignguNm']}",
        )
        for item in page.items
        if str(item.get("lDongRegnCd", "")).isdigit()
        and str(item.get("lDongSignguCd", "")).isdigit()
        and item.get("lDongRegnNm")
        and item.get("lDongSignguNm")
    ]


@router.get("/categories", response_model=list[CodeItem])
async def categories() -> list[CodeItem]:
    page = await TourApiClient().fetch("lclsSystmCode2", numOfRows=30, pageNo=1)
    return [
        CodeItem(code=str(item.get("code", "")), name=str(item.get("name", "")))
        for item in page.items
        if str(item.get("code", "")) in CATEGORIES
    ]


@router.get("/regions/{slug}", response_model=Region)
def region_detail(slug: str) -> Region:
    region = REGIONS.get(slug)
    if not region:
        raise HTTPException(status_code=404, detail="Region not found")
    return region


@router.get("/places", response_model=PlacePage)
async def places(
    keyword: str | None = Query(default=None, max_length=100),
    region: str | None = None,
    category: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=30),
    sort: Literal["title", "updated", "created"] = "updated",
) -> PlacePage:
    if region and region not in REGIONS:
        raise HTTPException(status_code=422, detail="Unsupported region")
    if category and category not in CATEGORIES:
        raise HTTPException(status_code=422, detail="Unsupported category")
    operation = "searchKeyword2" if keyword and keyword.strip() else "areaBasedList2"
    params: dict[str, str | int] = {"pageNo": page, "numOfRows": page_size, "arrange": SORTS[sort]}
    if operation == "searchKeyword2":
        params["keyword"] = keyword.strip()
    if region:
        selected = REGIONS[region]
        params["lDongRegnCd"] = selected.legal_region_code
        if selected.signgu_code:
            params["lDongSignguCd"] = selected.signgu_code
    if category:
        params["lclsSystm1"] = category
    upstream = await TourApiClient().fetch(operation, **params)
    return PlacePage(
        items=[place for raw in upstream.items if (place := place_from_raw(raw))],
        total=upstream.total,
        page=page,
        page_size=page_size,
    )


async def place_images_for(content_id: str) -> list[PlaceImage]:
    page = await TourApiClient().fetch(
        "detailImage2", contentId=content_id, imageYN="Y", pageNo=1, numOfRows=30
    )
    return [image for raw in page.items if (image := licensed_image(raw))]


@router.get("/places/{content_id}/images", response_model=list[PlaceImage])
async def place_images(content_id: str) -> list[PlaceImage]:
    if not content_id.isdigit():
        raise HTTPException(status_code=404, detail="Place not found")
    return await place_images_for(content_id)


@router.get("/places/{content_id}", response_model=Place)
async def place_detail(content_id: str) -> Place:
    if not content_id.isdigit():
        raise HTTPException(status_code=404, detail="Place not found")
    common = await TourApiClient().fetch("detailCommon2", contentId=content_id)
    if not common.items:
        raise HTTPException(status_code=404, detail="Place not found")
    raw = common.items[0]
    place = place_from_raw(raw, detail=True)
    if not place or place.content_id != content_id:
        raise HTTPException(status_code=502, detail="Invalid tourism data")
    if place.content_type_id:
        intro = await TourApiClient().fetch(
            "detailIntro2", contentId=content_id, contentTypeId=place.content_type_id
        )
        if intro.items:
            fields = (
                "usetime",
                "restdate",
                "usefee",
                "infocenter",
                "parking",
                "usetimeculture",
                "restdateculture",
                "usefee",
                "opentimefood",
            )
            place.usage = {
                key: value for key in fields if (value := plain_text(intro.items[0].get(key)))
            } or None
    images = await place_images_for(content_id)
    place.image = images[0] if images else place.image
    try:
        region = await region_for_raw(raw, TourApiClient())
    except TourApiError:
        # Region resolution only supports optional local persistence. Keep the
        # live public detail response available when code lookup is unavailable.
        region = None
    place.db_id = store_viewed_place(place, region)
    return place


@router.get("/events", response_model=EventPage)
async def events(
    region: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=30),
) -> EventPage:
    if region and region not in REGIONS:
        raise HTTPException(status_code=422, detail="Unsupported region")
    today = date.today()
    params: dict[str, str | int] = {"pageNo": page, "numOfRows": page_size, "arrange": "C"}
    if region:
        selected = REGIONS[region]
        params["lDongRegnCd"] = selected.legal_region_code
        if selected.signgu_code:
            params["lDongSignguCd"] = selected.signgu_code
    client = TourApiClient()
    upcoming = await client.fetch(
        "searchFestival2", eventStartDate=today.strftime("%Y%m%d"), **params
    )
    upcoming_items = [event for raw in upcoming.items if (event := event_from_raw(raw, today))]
    ongoing_items = []
    if page == 1:
        # A bounded lookback includes recently started events without sweeping historical data.
        ongoing = await client.fetch(
            "searchFestival2",
            eventStartDate=(today - timedelta(days=90)).strftime("%Y%m%d"),
            eventEndDate=today.strftime("%Y%m%d"),
            **params,
        )
        ongoing_items = [
            event
            for raw in ongoing.items
            if (event := event_from_raw(raw, today)) and event.status == "ongoing"
        ]
    unique = {event.content_id: event for event in ongoing_items + upcoming_items}
    return EventPage(
        items=list(unique.values())[:page_size],
        total=upcoming.total + len(ongoing_items),
        page=page,
        page_size=page_size,
    )
