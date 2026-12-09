# 시스템 경계 — Phase 0

## 현재 구현

```text
브라우저 / React Router (5173)
             │
             └── GET /api/v1/health
                        │
                        ▼
                   FastAPI (8000)
```

- API 기본 주소는 `VITE_API_BASE_URL`로 설정합니다.
- API는 `CORS_ORIGINS`에 등록된 웹 출처만 브라우저 접근을 허용합니다.
- 상태 엔드포인트는 DB나 외부 서비스 상태를 검사하지 않습니다.
- Phase 0 화면은 동작 확인용 스캐폴드이고 최종 UI가 아닙니다.

## 앞으로 구현할 구조 (현재 미구현)

```text
React SPA
 ├─ Supabase Auth (JWT 발급)
 ├─ FastAPI REST API (요청 검증, 권한, 일정 CRUD)
 │   ├─ PostgreSQL (사용자별 데이터)
 │   └─ TourAPI (국내 관광정보)
 └─ 지도 SDK (장소 마커 및 선택 연동)
```

### 원칙

- 프론트는 개인 데이터 DB를 직접 쓰지 않고 FastAPI를 사용합니다.
- FastAPI는 JWT 서명을 검증하고 모든 개인 데이터 CRUD에서 사용자 소유권을 확인합니다.
- 외부 API의 평점, 이동시간, 리뷰 등을 임의로 생성하지 않습니다.
- 여행 저장/읽기, 공유/PDF는 개발 완료 후에만 UI에서 활성화합니다.
- 확정된 디자인 기준은 [디자인 명세](design-spec.md)를 따릅니다.

## 초기 라우트 예약

`/`, `/explore`, `/places`, `/regions/:slug`, `/places/:id`, `/events`, `/guides`, `/auth/login`, `/auth/signup`, `/auth/callback`, `/trips/new`, `/trips/:id`, `/my-trips`, `/share/:token`.

Phase 0에서는 이 경로들이 각자의 안내 화면을 보여줄 뿐, **보호 라우트/기능을 구현하지 않았습니다.** 인증이 완성되기 전 공개 배포 시 해당 경로에서 데이터를 받거나 저장하지 않습니다.

## Phase 2 데이터 기반

- PostgreSQL 스키마는 `apps/api/migrations/`의 Alembic 마이그레이션으로 관리합니다. 로컬 DB에도 동일한 마이그레이션을 적용할 수 있습니다.
- `regions`는 `places`, `trips`의 기준입니다. 지역이나 장소가 참조 중이면 삭제를 제한하고, 장소 삭제 시 여행 항목은 장소 FK만 `NULL`로 바꾸어 표시용 스냅샷을 보존합니다.
- `place_images`, `favorites`는 장소 삭제 시 함께 삭제합니다. `trip_items`, `share_links`는 여행 삭제 시 함께 삭제합니다.
- Supabase Auth의 사용자 UUID는 `trips.owner_id`, `favorites.user_id`에 저장합니다. 로컬 PostgreSQL에 `auth.users`가 없으므로 DB 외래키는 두지 않습니다. 후속 인증 계층에서 JWT의 사용자 ID를 검증하고 소유권을 확인해야 합니다.
- `/api/v1/health`는 프로세스 상태만 확인합니다. `/api/v1/ready`는 `DATABASE_URL`의 PostgreSQL에 `SELECT 1`을 실행하며, 설정 누락이나 연결 오류 시 503을 반환합니다.
- PostgreSQL 통합 테스트는 개발 인스턴스와 분리된 `rounovi_test` DB와 제한된 전용 계정에서만 실행합니다. 실제 연결의 DB명·계정·서버 주소·포트·개발 DB 접속 불가 여부와 기존 객체 부재를 확인한 뒤, 같은 Connection을 Alembic upgrade/downgrade에 전달합니다. 조건이 없으면 로컬 테스트를 건너뜁니다.

## Phase 3 관광정보 연동

- FastAPI만 `TOUR_API_SERVICE_KEY`를 사용합니다. 프론트엔드는 `/api/v1/regions`, `/api/v1/categories`, `/api/v1/places`, `/api/v1/places/{content_id}`, `/api/v1/places/{content_id}/images`, `/api/v1/events`를 호출합니다. URL의 `content_id`는 TourAPI의 숫자형 콘텐츠 ID이며 DB의 UUID `places.id`와 다릅니다.
- 검색은 TourAPI의 법정동 `lDongRegnCd`/`lDongSignguCd`, 신분류 `lclsSystm1`을 사용합니다. `areaCode`, `cat1`~`cat3`는 사용하지 않습니다. 지역 slug와 법정동 코드는 별도로 관리합니다. 정렬은 공식 지원 항목인 제목순·수정일순·생성일순만 제공합니다.
- 목록 검색은 DB에 저장하지 않습니다. 상세 조회한 장소 중 알려진 지역 코드에 속하는 장소만 `external_content_id` 유니크 조건으로 온디맨드 갱신합니다. DB가 미설정이거나 불가해도 공개 관광정보 조회는 계속 가능합니다. 기존 스키마 변경은 없습니다.
- 이미지는 개별 `cpyrhtDivCd=Type1`과 HTTPS URL이 확인된 경우에만 표시하고 출처와 공공누리 제1유형을 함께 전달합니다. 유형이 없거나 제3유형인 이미지는 카드 크롭을 피하기 위해 빈 이미지 상태를 사용합니다. 관광지 설명 HTML은 태그와 스크립트를 제거한 텍스트로 전달합니다.
- 행사 검색은 향후 시작 행사와 최근 90일 내 시작한 행사를 제한된 페이지로 조회한 뒤 실제 시작·종료일로 진행 중·예정을 판정합니다. 90일보다 오래 진행 중인 행사나 조회 페이지 밖의 행사는 누락될 수 있으므로 전체 행사 목록으로 간주하지 않습니다.
- TourAPI 응답은 HTTP 상태와 본문 `resultCode`를 모두 확인합니다. 호출 제한·타임아웃·형식 오류·빈 결과를 구별하고, 서비스 키를 클라이언트 응답이나 HTTPX 요청 로그에 노출하지 않습니다. 코드 목록만 프로세스 메모리에 10분 보관하며, 실시간 장소 검색·상세·행사 결과는 대량 캐싱하거나 수집하지 않습니다.
- API 명세와 이미지 조건: [공공데이터포털 국문 관광정보 서비스](https://www.data.go.kr/data/15101578/openapi.do), [공공누리 유형 안내](https://www.copyright.or.kr/gov/nuri/guide/index.do).
