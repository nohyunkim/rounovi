import { Link } from 'react-router'

export function LandingPage() {
  return (
    <main className="mx-auto flex min-h-[65vh] max-w-6xl flex-col justify-center px-5 py-16">
      <p className="mb-5 text-sm font-semibold text-blue-700">ROUNOVI · 개발 Phase 0</p>
      <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
        다음 여행은 어디로 떠나볼까요?
      </h1>
      <p className="mt-5 max-w-xl leading-7 text-slate-600">
        국내 여행지 탐색과 일정 관리 플랫폼을 준비하고 있습니다.
        현재 화면은 실행 환경과 기본 라우팅을 검증하기 위한 초기 화면입니다.
      </p>
      <div className="mt-8">
        <Link to="/explore" className="inline-block bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800">
          여행지 탐색 페이지로 이동
        </Link>
      </div>
    </main>
  )
}
