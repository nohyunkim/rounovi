import asyncio
from datetime import date, timedelta

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.catalog import plain_text
from app.services.tour_api import TourApiClient, TourApiError, TourPage, normalize_response

client = TestClient(app)


def response(items=None, total=0, code="0000"):
    return {
        "response": {
            "header": {"resultCode": code, "resultMsg": "OK"},
            "body": {"items": {"item": items or []}, "totalCount": total},
        }
    }


def test_response_normalization_empty_single_and_provider_error() -> None:
    assert normalize_response(response()).items == []
    assert normalize_response(response({"contentid": "123"}, 1)).total == 1
    with pytest.raises(TourApiError) as error:
        normalize_response(response(code="30"))
    assert error.value.kind == "quota"
    with pytest.raises(TourApiError):
        normalize_response({"response": {"header": {"resultCode": "0000"}, "body": {"items": []}}})


def test_korean_text_with_literal_ampersand_survives_html_sanitization() -> None:
    assert plain_text("서울경복궁 갈비구이&불고기") == "서울경복궁 갈비구이&불고기"
    assert plain_text("<p>성산&nbsp;일출봉 &amp; 바다<script>alert(1)</script></p>") == (
        "성산 일출봉 & 바다"
    )


def test_encoded_key_is_sent_once_and_timeout_is_distinct(monkeypatch) -> None:
    settings = TourApiClient().settings
    monkeypatch.setattr(settings, "tour_api_service_key", "abc%2Bdef%2Fghi")
    seen = []

    def handle(request: httpx.Request) -> httpx.Response:
        seen.append(request.url)
        return httpx.Response(200, json=response())

    page = asyncio.run(TourApiClient(httpx.MockTransport(handle)).fetch("areaBasedList2", pageNo=1))
    assert page.total == 0
    assert seen[0].params["serviceKey"] == "abc+def/ghi"
    assert "%252B" not in str(seen[0])

    def timeout(_request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timeout")

    with pytest.raises(TourApiError) as error:
        asyncio.run(TourApiClient(httpx.MockTransport(timeout)).fetch("areaBasedList2"))
    assert error.value.kind == "timeout"

    def invalid_json(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text="not-json")

    with pytest.raises(TourApiError) as error:
        asyncio.run(TourApiClient(httpx.MockTransport(invalid_json)).fetch("areaBasedList2"))
    assert error.value.kind == "invalid_response"


def test_keyword_is_utf8_encoded_once_without_unrequested_filters(monkeypatch) -> None:
    settings = TourApiClient().settings
    monkeypatch.setattr(settings, "tour_api_service_key", "test-key")
    seen = []

    def handle(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json=response({"contentid": "126435", "title": "성산일출봉"}, 1))

    page = asyncio.run(
        TourApiClient(httpx.MockTransport(handle)).fetch(
            "searchKeyword2", keyword="성산일출봉", pageNo=1, numOfRows=12
        )
    )

    assert page.total == 1
    assert seen[0].url.params["keyword"] == "성산일출봉"
    assert "%EC%84%B1%EC%82%B0%EC%9D%BC%EC%B6%9C%EB%B4%89" in str(seen[0].url)
    assert "%25EC%25" not in str(seen[0].url)
    assert not {"lDongRegnCd", "lDongSignguCd", "lclsSystm1", "arrange"} & seen[0].url.params.keys()


def test_unmapped_official_region_uses_verified_code_metadata(monkeypatch) -> None:
    captured = []

    async def fetch(_self, operation, **params):
        captured.append((operation, params))
        if operation == "detailCommon2":
            return TourPage(
                [
                    {
                        "contentid": "321",
                        "title": "검증 장소",
                        "lDongRegnCd": "11",
                        "lDongSignguCd": "110",
                    }
                ],
                1,
            )
        if operation == "ldongCode2":
            return TourPage(
                [
                    {
                        "lDongRegnCd": "11",
                        "lDongRegnNm": "서울특별시",
                        "lDongSignguCd": "110",
                        "lDongSignguNm": "종로구",
                    }
                ],
                1,
            )
        return TourPage([], 0)

    stored = []
    monkeypatch.setattr(TourApiClient, "fetch", fetch)
    monkeypatch.setattr(
        "app.api.v1.catalog.store_viewed_place", lambda place, region: stored.append(region)
    )
    result = client.get("/api/v1/places/321")

    assert result.status_code == 200
    assert stored[0].slug == "tourapi-11-110"
    assert stored[0].name == "서울특별시 종로구"
    assert stored[0].legal_region_code == "11"
    assert stored[0].signgu_code == "110"
    assert any(
        operation == "ldongCode2" and params["lDongListYn"] == "Y" for operation, params in captured
    )


def test_region_code_failure_does_not_break_live_place_detail(monkeypatch) -> None:
    async def fetch(_self, operation, **_params):
        if operation == "detailCommon2":
            return TourPage(
                [
                    {
                        "contentid": "654",
                        "title": "실시간 장소",
                        "lDongRegnCd": "11",
                        "lDongSignguCd": "110",
                    }
                ],
                1,
            )
        if operation == "ldongCode2":
            raise TourApiError("upstream")
        return TourPage([], 0)

    stored = []
    monkeypatch.setattr(TourApiClient, "fetch", fetch)
    monkeypatch.setattr(
        "app.api.v1.catalog.store_viewed_place",
        lambda place, region: stored.append((place.content_id, region)),
    )
    result = client.get("/api/v1/places/654")

    assert result.status_code == 200
    assert result.json()["name"] == "실시간 장소"
    assert result.json()["db_id"] is None
    assert stored == [("654", None)]


def test_search_region_and_category_use_new_codes(monkeypatch) -> None:
    calls = []

    async def fetch(_self, operation, **params):
        calls.append((operation, params))
        return TourPage(
            [
                {
                    "contentid": "123",
                    "title": "성산일출봉",
                    "lclsSystm1": "NA",
                    "cpyrhtDivCd": "Type3",
                    "firstimage": "https://example.test/photo.jpg",
                }
            ],
            1,
        )

    monkeypatch.setattr(TourApiClient, "fetch", fetch)
    result = client.get(
        "/api/v1/places?keyword=성산&region=gangneung&category=NA&page=2&page_size=5"
    )
    assert result.status_code == 200
    assert result.json()["total"] == 1
    assert result.json()["items"][0]["image"] is None
    operation, params = calls[0]
    assert operation == "searchKeyword2"
    assert params["keyword"] == "성산"
    assert params["lDongRegnCd"] == "51"
    assert params["lDongSignguCd"] == "150"
    assert params["lclsSystm1"] == "NA"
    assert not {"areaCode", "cat1", "cat2", "cat3"} & params.keys()
    assert client.get("/api/v1/places?page_size=31").status_code == 422

    calls.clear()
    assert client.get("/api/v1/places?region=jeju").status_code == 200
    assert calls[0][0] == "areaBasedList2"
    assert calls[0][1]["lDongRegnCd"] == "50"


def test_region_codes_use_official_regn_and_signgu_fields(monkeypatch) -> None:
    calls = []

    async def fetch(_self, operation, **params):
        calls.append((operation, params))
        return TourPage(
            [
                {
                    "lDongRegnCd": "11",
                    "lDongRegnNm": "서울특별시",
                    "lDongSignguCd": "110",
                    "lDongSignguNm": "종로구",
                }
            ],
            1,
        )

    monkeypatch.setattr(TourApiClient, "fetch", fetch)
    result = client.get("/api/v1/regions/codes")

    assert result.status_code == 200
    assert result.json() == [{"code": "11110", "name": "서울특별시 종로구"}]
    assert calls == [("ldongCode2", {"lDongListYn": "Y", "numOfRows": 1000, "pageNo": 1})]


def test_detail_uses_external_id_and_sanitizes_html(monkeypatch) -> None:
    calls = []

    async def fetch(_self, operation, **params):
        calls.append(operation)
        if operation == "detailCommon2":
            return TourPage(
                [
                    {
                        "contentid": "123",
                        "title": "테스트 관광지",
                        "contenttypeid": "12",
                        "overview": "<p>소개<script>alert(1)</script></p>",
                        "lDongRegnCd": "50",
                    }
                ],
                1,
            )
        if operation == "detailIntro2":
            return TourPage([{"usetime": "09:00–18:00"}], 1)
        return TourPage([{"originimgurl": "https://example.test/p.jpg", "cpyrhtDivCd": "Type1"}], 1)

    monkeypatch.setattr(TourApiClient, "fetch", fetch)
    monkeypatch.setattr("app.api.v1.catalog.store_viewed_place", lambda *_args: None)
    result = client.get("/api/v1/places/123")
    assert result.status_code == 200
    assert result.json()["content_id"] == "123"
    assert "<script>" not in result.json()["description"]
    assert "alert(1)" not in result.json()["description"]
    assert result.json()["image"]["license_type"] == "공공누리 제1유형"
    assert calls == ["detailCommon2", "detailIntro2", "detailImage2"]


def test_upstream_failures_have_safe_status_and_message(monkeypatch) -> None:
    async def fail(_self, _operation, **_params):
        raise TourApiError("quota")

    monkeypatch.setattr(TourApiClient, "fetch", fail)
    result = client.get("/api/v1/places")
    assert result.status_code == 429
    assert result.json()["code"] == "quota"
    assert "serviceKey" not in result.text


def test_events_only_include_valid_current_or_future_dates(monkeypatch) -> None:
    today = date.today()
    ongoing = {
        "contentid": "123",
        "title": "검증된 행사",
        "eventstartdate": (today - timedelta(days=1)).strftime("%Y%m%d"),
        "eventenddate": (today + timedelta(days=1)).strftime("%Y%m%d"),
    }
    upcoming = {
        **ongoing,
        "contentid": "789",
        "eventstartdate": (today + timedelta(days=2)).strftime("%Y%m%d"),
        "eventenddate": (today + timedelta(days=3)).strftime("%Y%m%d"),
    }

    async def fetch(_self, operation, **params):
        assert operation == "searchFestival2"
        if "eventEndDate" in params:
            assert params["eventStartDate"] == (today - timedelta(days=90)).strftime("%Y%m%d")
            return TourPage([ongoing], 1)
        assert params["eventStartDate"] == today.strftime("%Y%m%d")
        return TourPage([upcoming, {**ongoing, "contentid": "456", "eventenddate": "invalid"}], 2)

    monkeypatch.setattr(TourApiClient, "fetch", fetch)
    result = client.get("/api/v1/events")
    assert result.status_code == 200
    assert {item["status"] for item in result.json()["items"]} == {"ongoing", "upcoming"}
    assert len(result.json()["items"]) == 2
