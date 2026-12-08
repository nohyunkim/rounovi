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
