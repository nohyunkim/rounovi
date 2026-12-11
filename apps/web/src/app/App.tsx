import { lazy, Suspense } from 'react'
import { Outlet, Route, Routes } from 'react-router'
import { AuthProvider } from '../auth/AuthContext'
import { FavoritesProvider } from '../auth/FavoritesContext'
import { ProtectedRoute } from '../auth/ProtectedRoute'
import { ContentState } from '../components/ContentState'
import { SiteHeader } from '../components/SiteHeader'
import { LandingPage } from '../pages/LandingPage'
import { PlaceholderPage } from '../pages/PlaceholderPage'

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
  return <>
    <SiteHeader />
    <Suspense fallback={<main className="route-loading"><ContentState kind="loading" title="페이지를 불러오는 중입니다." /></main>}><Outlet /></Suspense>
    <footer className="site-footer"><span>ROUNOVI</span><span>여행을 가깝게, 더 편리하게.</span></footer>
  </>
}

function Stub({ title, phase, detail }: { title: string; phase: string; detail: string }) {
  return <PlaceholderPage title={title} phase={phase} detail={detail} />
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
      <Route element={<ProtectedRoute />}><Route path="/my-trips" element={<MyFavoritesPage />} /><Route path="/trips/new" element={<NewTripPage />} /><Route path="/trips/:id" element={<Suspense fallback={<main className="route-loading" role="status">여행 일정을 불러오는 중입니다.</main>}><TripEditorPage /></Suspense>} /></Route>
      <Route path="/share/:token" element={<Suspense fallback={<main className="route-loading" role="status">공유 일정을 불러오는 중입니다.</main>}><SharedTripPage /></Suspense>} />
      <Route path="/share" element={<Suspense fallback={<main className="route-loading" role="status">공유 일정을 불러오는 중입니다.</main>}><SharedTripPage /></Suspense>} />
      <Route path="*" element={<Stub title="페이지를 찾을 수 없습니다" phase="404" detail="요청한 주소가 존재하지 않습니다." />} />
    </Route>
  </Routes></FavoritesProvider></AuthProvider>
}
