import { Outlet, Route, Routes } from 'react-router'
import { AuthProvider } from '../auth/AuthContext'
import { FavoritesProvider } from '../auth/FavoritesContext'
import { AuthCallbackPage, AuthPage } from '../auth/AuthPages'
import { ProtectedRoute } from '../auth/ProtectedRoute'
import { SiteHeader } from '../components/SiteHeader'
import { EventsPage } from '../pages/EventsPage'
import { ExplorePage } from '../pages/ExplorePage'
import { LandingPage } from '../pages/LandingPage'
import { MyFavoritesPage } from '../pages/MyFavoritesPage'
import { NewTripPage } from '../pages/NewTripPage'
import { TripEditorPage } from '../pages/TripEditorPage'
import { SharedTripPage } from '../pages/SharedTripPage'
import { PlaceDetailPage } from '../pages/PlaceDetailPage'
import { PlacesPage } from '../pages/PlacesPage'
import { PlaceholderPage } from '../pages/PlaceholderPage'
import { RegionPage } from '../pages/RegionPage'

function AppLayout() {
  return <>
    <SiteHeader />
    <Outlet />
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
      <Route path="/guides" element={<Stub title="여행 가이드" phase="Phase 3" detail="검증 가능한 여행 정보와 가이드를 제공합니다." />} />
      <Route path="/auth/login" element={<AuthPage />} />
      <Route path="/auth/signup" element={<AuthPage signup />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route element={<ProtectedRoute />}><Route path="/my-trips" element={<MyFavoritesPage />} /><Route path="/trips/new" element={<NewTripPage />} /><Route path="/trips/:id" element={<TripEditorPage />} /></Route>
      <Route path="/share/:token" element={<SharedTripPage />} />
      <Route path="/share" element={<SharedTripPage />} />
      <Route path="*" element={<Stub title="페이지를 찾을 수 없습니다" phase="404" detail="요청한 주소가 존재하지 않습니다." />} />
    </Route>
  </Routes></FavoritesProvider></AuthProvider>
}
