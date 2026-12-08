import { ApiHealthCheck } from '../components/ApiHealthCheck'

export function ExplorePage() {
  return (
    <main className="mx-auto max-w-6xl px-5 py-16">
      <p className="text-sm font-semibold text-blue-700">Phase 0 · 실행 환경 확인</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">여행지 탐색</h1>
      <p className="mt-4 max-w-xl leading-7 text-slate-600">
        실제 TourAPI 검색 및 사진 카드 UI는 Phase 3에서 구현합니다.
        지금은 브라우저에서 FastAPI 상태 엔드포인트에 연결되는지 확인할 수 있습니다.
      </p>
      <ApiHealthCheck />
    </main>
  )
}
