# 첫 GitHub Issue — 복사해서 사용

**제목:** `[Chore] Phase 0 — React·FastAPI 모노레포 초기 구성`

**본문:**

## 목적
ROUNOVI의 코드 개발을 시작하기 위해 React 웹과 FastAPI API의 실행·테스트·CI 기본 구성을 준비한다.

## 할 일
- [ ] 웹/API 의존성 설치
- [ ] 각 앱 `.env` 생성 (값은 GitHub에 커밋하지 않음)
- [ ] 웹과 API 동시 실행
- [ ] 브라우저에서 `/explore`의 API 연결 확인
- [ ] 프론트 린트·타입 검사·테스트·빌드
- [ ] API 테스트·Ruff
- [ ] `package-lock.json` 커밋 및 CI `npm ci` 전환
- [ ] GitHub Actions CI 통과

## 제외 범위
- 확정 디자인의 실제 구현(Phase 1)
- 인증·DB·TourAPI·지도·일정 CRUD 연동(후속 Phase)

## 완료 기준
웹/API 로컬 실행, 상태 API 200 응답, 위 품질검사 및 GitHub Actions 성공.

**브랜치:** `chore/project-setup`  
**커밋 예시:** `chore: scaffold ROUNOVI web and api apps`
