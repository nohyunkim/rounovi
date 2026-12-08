"""A small, key-safe client for the official Korean TourAPI."""

import asyncio
import logging
import time
from dataclasses import dataclass
from typing import Any
from urllib.parse import unquote

import httpx

from app.core.config import get_settings

# HTTPX's INFO request log includes the complete URL and therefore the service key.
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)

OPERATIONS = {
    "areaBasedList2",
    "searchKeyword2",
    "detailCommon2",
    "detailIntro2",
    "detailImage2",
    "searchFestival2",
    "ldongCode2",
    "lclsSystmCode2",
}
CODE_OPERATIONS = {"ldongCode2", "lclsSystmCode2"}
_code_cache: dict[tuple[str, tuple[tuple[str, str | int], ...]], tuple[float, "TourPage"]] = {}


class TourApiError(Exception):
    def __init__(self, kind: str):
        self.kind = kind
        super().__init__(kind)


@dataclass(frozen=True)
class TourPage:
    items: list[dict[str, Any]]
    total: int


def normalize_response(payload: Any) -> TourPage:
    if not isinstance(payload, dict):
        raise TourApiError("invalid_response")
    envelope = payload.get("response")
    if not isinstance(envelope, dict):
        # Some gateway errors omit the response envelope.
        code = str(payload.get("resultCode", ""))
        raise TourApiError(
            "quota"
            if code in {"22", "30", "LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR"}
            else "upstream"
        )
    header = envelope.get("header")
    if not isinstance(header, dict):
        raise TourApiError("invalid_response")
    code = str(header.get("resultCode", ""))
    if code == "03":
        return TourPage([], 0)
    if code not in {"0000", "00"}:
        raise TourApiError(
            "quota"
            if code in {"22", "30", "LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR"}
            else "upstream"
        )
    body = envelope.get("body")
    if not isinstance(body, dict):
        raise TourApiError("invalid_response")
    try:
        total = int(body.get("totalCount", 0))
    except (ValueError, TypeError) as error:
        raise TourApiError("invalid_response") from error
    if total < 0:
        raise TourApiError("invalid_response")
    items = body.get("items")
    if items in (None, ""):
        items = {}
    if not isinstance(items, dict):
        raise TourApiError("invalid_response")
    raw = items.get("item") or []
    if isinstance(raw, dict):
        raw = [raw]
    if not isinstance(raw, list) or any(not isinstance(item, dict) for item in raw):
        raise TourApiError("invalid_response")
    return TourPage(raw, total)


class TourApiClient:
    def __init__(self, transport: httpx.AsyncBaseTransport | None = None):
        self.settings = get_settings()
        self.transport = transport

    async def fetch(self, operation: str, **params: str | int) -> TourPage:
        if operation not in OPERATIONS:
            raise ValueError("Unsupported TourAPI operation")
        if not self.settings.tour_api_service_key:
            raise TourApiError("not_configured")
        cache_key = (operation, tuple(sorted(params.items())))
        if operation in CODE_OPERATIONS:
            cached = _code_cache.get(cache_key)
            if cached and cached[0] > time.monotonic():
                return cached[1]
        # A portal-issued encoded key is decoded once; HTTPX then encodes query parameters once.
        key = unquote(self.settings.tour_api_service_key)
        query = {
            "serviceKey": key,
            "MobileOS": "ETC",
            "MobileApp": self.settings.tour_api_mobile_app,
            "_type": "json",
            **params,
        }
        url = f"{self.settings.tour_api_base_url.rstrip('/')}/{operation}"
        timeout = httpx.Timeout(8.0, connect=3.0)
        async with httpx.AsyncClient(
            timeout=timeout, transport=self.transport, follow_redirects=False
        ) as client:
            for attempt in range(2):
                try:
                    response = await client.get(url, params=query)
                except httpx.TimeoutException as error:
                    if attempt == 0:
                        await asyncio.sleep(0.15)
                        continue
                    raise TourApiError("timeout") from error
                except httpx.RequestError as error:
                    raise TourApiError("upstream") from error
                if response.status_code == 429:
                    raise TourApiError("quota")
                if response.status_code >= 500 and attempt == 0:
                    await asyncio.sleep(0.15)
                    continue
                if response.status_code != 200:
                    raise TourApiError("upstream")
                try:
                    page = normalize_response(response.json())
                    if operation in CODE_OPERATIONS:
                        _code_cache[cache_key] = (time.monotonic() + 600, page)
                    return page
                except ValueError as error:
                    raise TourApiError("invalid_response") from error
        raise TourApiError("upstream")
