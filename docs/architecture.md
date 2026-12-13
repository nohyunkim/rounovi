# ROUNOVI 아키텍처

## 서비스 경계

Cloudflare Pages의 React SPA는 Supabase Google OAuth로 받은 액세스 토큰을 FastAPI에 전달합니다. FastAPI는 Supabase 프로젝트의 JWKS로 서명과 발급자·대상·만료를 검증하고, 여행 및 즐겨찾기 요청에서 사용자 ID로 소유권을 확인합니다. 개인 데이터는 PostgreSQL에 저장합니다. 공개 관광정보는 서버가 TourAPI에서 조회하며 서비스 키는 브라우저에 전달하지 않습니다.

프론트 API 주소는 `VITE_API_BASE_URL`, 서버의 허용 웹 출처는 `CORS_ORIGINS`로 설정합니다. `/api/v1/health`는 프로세스 응답만, `/api/v1/ready`는 PostgreSQL 연결의 `SELECT 1`만 확인합니다. 어느 쪽도 마이그레이션 적용이나 전체 기능의 정상 동작을 보증하지 않습니다.

배포 시 Cloudflare Pages의 Production과 Preview 환경에 `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`를 각각 설정합니다. `CF_PAGES=1` 빌드는 이 값의 존재와 URL 형식을 검사합니다. Render API의 `ENVIRONMENT=production`은 `DATABASE_URL`, `TOUR_API_SERVICE_KEY`, `SUPABASE_URL`을 요구합니다. `CORS_ORIGINS`에는 실제로 사용하는 웹 출처를 정확한 HTTPS origin으로 등록해야 합니다. Supabase OAuth 허용 리디렉션에는 해당 웹 출처의 `/auth/callback`을 포함해야 합니다. 이 저장소의 `.env.example` 파일은 변수 이름만 보여 주며 운영 값은 담지 않습니다.

주요 웹 경로는 `/`, `/explore`, `/places`, `/regions/:slug`, `/places/:id`, `/events`, `/guides`, `/auth/login`, `/auth/callback`, `/trips/new`, `/trips/:id`, `/my-trips`, `/share/:token`입니다. 인증이 필요한 화면은 보호 라우트를 거치며 서버도 별도로 권한을 검사합니다.

## 데이터와 마이그레이션

스키마의 기준은 `apps/api/migrations/versions/0001_data_foundation.py`와 `0002_trip_optional_region.py`입니다. 0001은 지역·장소·이미지·즐겨찾기·여행·일정 항목·공유 링크를 만들고, 0002는 장소를 아직 고르지 않은 여행을 위해 `trips.region_id`를 nullable로 변경합니다. Supabase 사용자 UUID는 `trips.owner_id`와 `favorites.user_id`에 저장하며 별도 Supabase DB의 `auth.users`를 참조하는 외래키는 없습니다. 장소 삭제 시 일정 항목의 장소 FK는 `NULL`로 바뀌고 표시용 스냅샷은 남습니다. 공유 토큰은 해시만 저장하며 링크를 폐기하거나 재발급할 수 있습니다.

운영 DB의 `/ready` 200 응답만으로 서비스 테이블의 존재를 판단하지 마세요. 운영 마이그레이션은 별도로 스키마 상태·백업·배포 순서를 검토한 뒤 실행해야 합니다. 테스트는 별도 서버·DB·제한된 계정과 `TEST_DB_EXPECTED_*` 검증을 통과한 경우에만 통합 테스트를 실행합니다. 상세한 역할 분리 계획은 [DB 역할 분리 문서](db-role-separation-plan.md)를 참고하세요.

## 관광정보와 이미지

FastAPI는 `/api/v1/regions`, `/categories`, `/places`, `/places/{content_id}`, `/places/{content_id}/images`, `/events`에서 TourAPI 자료를 제공합니다. URL의 숫자형 `content_id`와 DB의 장소 UUID는 다른 식별자입니다. 목록 조회는 DB에 저장하지 않습니다. 상세 조회에서는 지역 코드를 확인할 수 있는 장소를 `external_content_id` 기준으로 저장·갱신할 수 있습니다. DB가 불가해도 공개 관광정보 조회는 계속할 수 있습니다.

검색은 법정동 코드 `lDongRegnCd`·`lDongSignguCd`와 신분류 `lclsSystm1`을 사용합니다. 행사 목록은 제한된 페이지와 기간에서 조회하므로 전체 행사 목록을 뜻하지 않습니다. TourAPI 응답의 HTTP 상태와 `resultCode`를 검사합니다. 관광지 설명은 HTML 태그를 제거한 텍스트로 전달합니다. 이미지는 개별 `cpyrhtDivCd=Type1`과 HTTPS URL이 확인된 경우에만 표시하고 출처를 함께 전달합니다. 배포 사진의 원본 및 라이선스는 [사진 출처](photo-sources.md)에 기록합니다.

API와 라이선스 기준: [공공데이터포털 관광정보 서비스](https://www.data.go.kr/data/15101578/openapi.do), [공공누리 유형 안내](https://www.copyright.or.kr/gov/nuri/guide/index.do).
