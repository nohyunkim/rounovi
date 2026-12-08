"""Curated region mapping and TourAPI response normalization."""

import re
from datetime import date
from html.parser import HTMLParser
from typing import Any
from urllib.parse import urlparse

from app.schemas.catalog import Event, Place, PlaceImage, Region

SOURCE = "한국관광공사 TourAPI 국문 관광정보 서비스"

REGIONS = {
    "jeju": Region(
        slug="jeju",
        name="제주도",
        legal_region_code="50",
        signgu_code=None,
        introduction="제주특별자치도의 자연과 해안 풍경을 탐색해 보세요.",
    ),
    "busan": Region(
        slug="busan",
        name="부산",
        legal_region_code="26",
        signgu_code=None,
        introduction="부산광역시의 바다와 도시 풍경을 탐색해 보세요.",
    ),
    "gangneung": Region(
        slug="gangneung",
        name="강릉",
        legal_region_code="51",
        signgu_code="150",
        introduction="강원특별자치도 강릉시의 해변과 문화를 탐색해 보세요.",
    ),
    "gyeongju": Region(
        slug="gyeongju",
        name="경주",
        legal_region_code="47",
        signgu_code="130",
        introduction="경상북도 경주시의 역사 유적을 탐색해 보세요.",
    ),
}

# Official first-depth lclsSystm codes. The code endpoint is also exposed for verification.
CATEGORIES = {
    "NA": "자연관광",
    "HS": "역사관광",
    "VE": "문화관광",
    "EX": "체험관광",
    "LS": "레저스포츠",
    "FD": "음식",
    "AC": "숙박",
    "SH": "쇼핑",
    "EV": "축제·행사",
}
SORTS = {"title": "A", "updated": "C", "created": "D"}


class _TextExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.ignored = 0

    def handle_starttag(self, tag: str, _attrs: list[tuple[str, str | None]]) -> None:
        if tag in {"script", "style"}:
            self.ignored += 1

    def handle_endtag(self, tag: str) -> None:
        if tag in {"script", "style"} and self.ignored:
            self.ignored -= 1

    def handle_data(self, data: str) -> None:
        if not self.ignored:
            self.parts.append(data)


def plain_text(value: Any) -> str | None:
    if not isinstance(value, str) or not value.strip():
        return None
    parser = _TextExtractor()
    # Provider titles sometimes contain a literal ampersand before Korean text
    # (for example "갈비구이&불고기"). HTMLParser treats that as an entity and
    # can drop the remainder, so escape only ampersands that are not valid HTML
    # entities or numeric references before parsing the markup.
    markup = re.sub(
        r"&(?!#(?:x[0-9a-fA-F]+|[0-9]+);|[A-Za-z][A-Za-z0-9]+;)",
        "&amp;",
        value,
    )
    parser.feed(markup)
    return " ".join(" ".join(parser.parts).split()) or None


def safe_image_url(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    parsed = urlparse(value)
    return value if parsed.scheme == "https" and parsed.netloc else None


def licensed_image(raw: dict[str, Any], url_field: str = "originimgurl") -> PlaceImage | None:
    # Type3 prohibits alteration; list cards crop images, so only Type1 is shown.
    if raw.get("cpyrhtDivCd") != "Type1":
        return None
    url = safe_image_url(raw.get(url_field))
    if not url:
        return None
    return PlaceImage(url=url, license_type="공공누리 제1유형", credit=SOURCE)


def coordinates(raw: dict[str, Any]) -> tuple[float | None, float | None]:
    try:
        lat, lon = float(raw["mapy"]), float(raw["mapx"])
    except (KeyError, ValueError, TypeError):
        return None, None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return None, None
    return lat, lon


def place_from_raw(raw: dict[str, Any], *, detail: bool = False) -> Place | None:
    content_id = str(raw.get("contentid", "")).strip()
    title = plain_text(raw.get("title"))
    if not content_id.isdigit() or not title:
        return None
    lat, lon = coordinates(raw)
    image = licensed_image(raw, "firstimage")
    return Place(
        content_id=content_id,
        name=title,
        category=str(raw.get("lclsSystm1") or ""),
        category_name=CATEGORIES.get(str(raw.get("lclsSystm1") or "")),
        address=plain_text(" ".join(str(raw.get(key) or "") for key in ("addr1", "addr2"))),
        latitude=lat,
        longitude=lon,
        description=plain_text(raw.get("overview")) if detail else None,
        image=image,
        source=SOURCE,
        content_type_id=str(raw.get("contenttypeid") or "") or None,
        usage=None,
        db_id=None,
    )


def event_from_raw(raw: dict[str, Any], today: date) -> Event | None:
    place = place_from_raw(raw)
    if not place:
        return None
    try:
        start = date.fromisoformat(str(raw["eventstartdate"]))
        end = date.fromisoformat(str(raw["eventenddate"]))
    except (KeyError, TypeError, ValueError):
        return None
    if end < start or end < today:
        return None
    return Event(
        **place.model_dump(exclude={"description", "usage", "db_id"}),
        start_date=start,
        end_date=end,
        status="ongoing" if start <= today else "upcoming",
    )
