import { Outlet, Route, Routes } from 'react-router'
import { SiteHeader } from '../components/SiteHeader'
import { ExplorePage } from '../pages/ExplorePage'
import { LandingPage } from '../pages/LandingPage'
import { PlaceholderPage } from '../pages/PlaceholderPage'

function AppLayout() {
  return (
    <>
      <SiteHeader />
      <Outlet />
      <footer className="mx-auto max-w-6xl px-5 py-8 text-xs text-slate-500">
        ROUNOVI · Phase 0 스캐폴드 · 개인 여행 기능 미구현
      </footer>
    </>
  )
}

function Stub({ title, phase, detail }: { title: string; phase: string; detail: string }) {
  return <PlaceholderPage title={title} phase={phase} detail={detail} />
}

export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/places" element={<Stub title="여행지 검색" phase="Phase 3" detail="지역·카테고리·키워드 검색을 연결할 예정입니다." />} />
        <Route path="/places/:id" element={<Stub title="여행지 상세" phase="Phase 3" detail="관광정보와 사진, 위치를 연결할 예정입니다." />} />
        <Route path="/regions/:slug" element={<Stub title="지역 상세" phase="Phase 3" detail="지역 소개와 인기 여행지 구성을 원본 시안에 맞춰 구현합니다." />} />
        <Route path="/events" element={<Stub title="축제·행사" phase="Phase 3" detail="공공데이터로 실제 행사 정보를 제공할 예정입니다." />} />
        <Route path="/guides" element={<Stub title="여행 가이드" phase="Phase 3" detail="검증 가능한 여행 팁을 제공할 예정입니다." />} />
        <Route path="/auth/login" element={<Stub title="로그인" phase="Phase 4" detail="Supabase Auth 연결 이후 로그인 기능을 제공합니다." />} />
        <Route path="/auth/signup" element={<Stub title="회원가입" phase="Phase 4" detail="지원되는 인증 방식이 확정된 후 가입 기능을 제공합니다." />} />
        <Route path="/auth/callback" element={<Stub title="인증 처리" phase="Phase 4" detail="OAuth 로그인 콜백은 인증 개발 단계에서 연결합니다." />} />
        <Route path="/trips/new" element={<Stub title="새 여행 만들기" phase="Phase 5" detail="로그인 및 일정 생성 API 구현 후 활성화합니다." />} />
        <Route path="/trips/:id" element={<Stub title="여행 일정 편집기" phase="Phase 5" detail="날짜·시간순 타임라인·지도 3열 편집기를 구현합니다." />} />
        <Route path="/my-trips" element={<Stub title="내 여행" phase="Phase 6" detail="저장한 개인 여행과 즐겨찾기 목록을 구현합니다." />} />
        <Route path="/share/:token" element={<Stub title="공유 일정" phase="Phase 6" detail="읽기 전용 공개 링크를 구현할 예정입니다." />} />
        <Route path="*" element={<Stub title="페이지를 찾을 수 없습니다" phase="404" detail="요청한 주소가 존재하지 않습니다." />} />
      </Route>
    </Routes>
  )
}
