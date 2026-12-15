import { lazy, Suspense, useEffect } from 'react'
import { Link, Outlet, Route, Routes, useLocation } from 'react-router'
import { AuthProvider } from '../auth/AuthContext'
import { FavoritesProvider } from '../auth/FavoritesContext'
import { ProtectedRoute } from '../auth/ProtectedRoute'
import { ContentState } from '../components/ContentState'
import { SiteHeader } from '../components/SiteHeader'
import { LandingPage } from '../pages/LandingPage'
import { NotFoundPage } from '../pages/NotFoundPage'

const AuthPage = lazy(() => import('../auth/AuthPages').then(module => ({ default: module.AuthPage })))
const AuthCallbackPage = lazy(() => import('../auth/AuthPages').then(module => ({ default: module.AuthCallbackPage })))
const EventsPage = lazy(() => import('../pages/EventsPage').then(module => ({ default: module.EventsPage })))
const ExplorePage = lazy(() => import('../pages/ExplorePage').then(module => ({ default: module.ExplorePage })))
const GuidesPage = lazy(() => import('../pages/GuidesPage').then(module => ({ default: module.GuidesPage })))
const MyFavoritesPage = lazy(() => import('../pages/MyFavoritesPage').then(module => ({ default: module.MyFavoritesPage })))
const NewTripPage = lazy(() => import('../pages/NewTripPage').then(module => ({ default: module.NewTripPage })))
const PlaceDetailPage = lazy(() => import('../pages/PlaceDetailPage').then(module => ({ default: module.PlaceDetailPage })))
const PlacesPage = lazy(() => import('../pages/PlacesPage').then(module => ({ default: module.PlacesPage })))
const RegionPage = lazy(() => import('../pages/RegionPage').then(module => ({ default: module.RegionPage })))
const TripEditorPage = lazy(() => import('../pages/TripEditorPage').then(module => ({ default: module.TripEditorPage })))
const SharedTripPage = lazy(() => import('../pages/SharedTripPage').then(module => ({ default: module.SharedTripPage })))

function AppLayout() {
  const { pathname } = useLocation()
  useEffect(() => {
    const routeTitle = pathname === '/explore' || pathname === '/places' ? '여행지 탐색'
      : pathname.startsWith('/regions/') ? '지역 여행지'
      : pathname === '/events' ? '축제·행사'
      : pathname === '/my-trips' ? '내 여행'
      : pathname === '/trips/new' ? '새 여행 만들기'
      : pathname.startsWith('/trips/') ? '여행 일정 편집'
      : pathname === '/share' || pathname.startsWith('/share/') ? '공유 여행 일정'
      : pathname === '/auth/login' ? '로그인'
      : pathname === '/auth/callback' ? '로그인 확인'
      : pathname === '/auth/signup' ? '시작하기' : null
    if (routeTitle) document.title = `${routeTitle} | ROUNOVI`
  }, [pathname])
  return <>
    <SiteHeader />
    <Suspense fallback={<main className="route-loading"><ContentState kind="loading" title="페이지를 불러오는 중입니다." /></main>}><Outlet /></Suspense>
    <footer className="site-footer"><div><strong>rounovi<span>.</span></strong><p>국내 여행지를 찾고 나만의 일정을 만드세요.</p><small>관광정보 제공: 한국관광공사</small></div><nav aria-label="푸터 메뉴"><Link to="/places">여행지 탐색</Link><Link to="/guides">여행 가이드</Link><Link to="/my-trips">내 여행</Link></nav></footer>
  </>
}


export function App() {
  return <AuthProvider><FavoritesProvider><Routes>
    <Route element={<AppLayout />}>
      <Route path="/" element={<LandingPage />} />
      <Route path="/explore" element={<ExplorePage />} />
      <Route path="/places" element={<PlacesPage />} />
      <Route path="/places/:id" element={<PlaceDetailPage />} />
      <Route path="/regions/:slug" element={<RegionPage />} />
      <Route path="/events" element={<EventsPage />} />
      <Route path="/guides" element={<GuidesPage />} />
      <Route path="/auth/login" element={<AuthPage />} />
      <Route path="/auth/signup" element={<AuthPage signup />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route element={<ProtectedRoute />}><Route path="/my-trips" element={<MyFavoritesPage />} /><Route path="/trips/new" element={<NewTripPage />} /><Route path="/trips/:id" element={<Suspense fallback={<main className="route-loading"><ContentState kind="loading" title="여행 일정을 불러오는 중입니다." /></main>}><TripEditorPage /></Suspense>} /></Route>
      <Route path="/share/:token" element={<Suspense fallback={<main className="route-loading"><ContentState kind="loading" title="공유 일정을 불러오는 중입니다." /></main>}><SharedTripPage /></Suspense>} />
      <Route path="/share" element={<Suspense fallback={<main className="route-loading"><ContentState kind="loading" title="공유 일정을 불러오는 중입니다." /></main>}><SharedTripPage /></Suspense>} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes></FavoritesProvider></AuthProvider>
}
