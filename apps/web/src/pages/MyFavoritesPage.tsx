import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useFavorites } from '../auth/FavoritesContext'
import { useAuth } from '../auth/AuthContext'
import type { Place } from '../lib/api'
import { requestFailureMessage } from '../lib/api'
import { categoryLabel } from '../lib/categoryLabels'
import { dateRangeLabel } from '../lib/dateLabels'
import { TripSharingControls } from '../components/TripSharingControls'
import { listTrips, type Trip } from '../lib/trips'

export function splitTripsByDate(trips: Trip[], today: string) {
  return {
    upcoming: trips.filter(trip => trip.end_date >= today),
    past: trips.filter(trip => trip.end_date < today),
  }
}

function TripCards({ trips, token, past = false }: { trips: Trip[]; token: string; past?: boolean }) {
  return <div className="my-trip-grid">{trips.map(trip => <article className={`my-trip-card${past ? ' is-past' : ''}`} key={trip.id}>
    <div className="my-trip-card-head"><span className="my-trip-stage">{past ? '지난 여행' : '예정된 여행'}</span><span className="my-trip-date">{dateRangeLabel(trip.start_date, trip.end_date)}</span></div>
    <Link className="my-trip-title" to={`/trips/${trip.id}`}>{trip.title}</Link>
    <p className="my-trip-meta">{trip.items.length}개 장소를 담은 일정</p>
    <Link className="my-trip-edit" to={`/trips/${trip.id}`}>일정 열고 편집하기 <span aria-hidden="true">→</span></Link>
    <TripSharingControls trip={trip} accessToken={token} compact />
  </article>)}</div>
}

export function MyFavoritesPage() {
  const { favorites, loading, error, toggle, refresh } = useFavorites()
  const { session } = useAuth()
  const [trips, setTrips] = useState<Trip[]>([])
  const [tripsLoading, setTripsLoading] = useState(true)
  const [tripsError, setTripsError] = useState('')
  const token = session?.access_token ?? ''
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })
  const tripGroups = splitTripsByDate(trips, today)
  const loadTrips = useCallback(async () => {
    if (!token) return
    setTripsLoading(true); setTripsError('')
    try { setTrips(await listTrips(token)) } catch (cause) { setTripsError(requestFailureMessage(cause, '여행 목록을 불러오지 못했습니다.')) }
    finally { setTripsLoading(false) }
  }, [token])
  useEffect(() => { void loadTrips() }, [loadTrips])

  function remove(placeId: string, externalId: string, name: string, category: string, address: string | null) {
    if (!session) return
    const place: Place = {
      db_id: placeId, content_id: externalId, name, category, category_name: null,
      address, latitude: null, longitude: null, description: null, image: null,
      source: 'TourAPI', content_type_id: null, usage: null,
    }
    void toggle(place).catch(() => {})
  }

  return <main className="catalog-page">
    <header className="catalog-heading"><h1>내 여행</h1><p>여행 일정과 즐겨찾기를 모아볼 수 있습니다.</p></header>
    <section className="my-trips-section" aria-labelledby="trips-title"><div className="section-heading"><div><h2 id="trips-title">여행 일정</h2><p>저장한 일정을 이어서 편집하세요.</p></div><Link className="trip-primary" to="/trips/new">+ 새 여행 만들기</Link></div>
      {tripsLoading ? <p className="data-message" role="status">여행 목록을 불러오고 있습니다. 잠시만 기다려 주세요.</p> : tripsError ? <p className="data-message" role="alert">{tripsError} <button type="button" onClick={() => void loadTrips()}>다시 시도</button></p> : trips.length === 0 ? <div className="my-empty-state"><strong>첫 여행 일정을 만들어 보세요</strong><p>가고 싶은 장소와 날짜를 정하면 나만의 여행 계획을 시작할 수 있습니다.</p><Link className="trip-primary" to="/trips/new">새 여행 만들기</Link></div> : <div className="my-trip-groups">
        <section aria-labelledby="upcoming-trips-title"><h3 id="upcoming-trips-title">다가오는 여행 <span>{tripGroups.upcoming.length}</span></h3>{tripGroups.upcoming.length ? <TripCards trips={tripGroups.upcoming} token={token} /> : <p className="data-message">예정된 여행이 없습니다. 새로운 일정을 만들어 보세요.</p>}</section>
        {tripGroups.past.length > 0 && <section aria-labelledby="past-trips-title"><h3 id="past-trips-title">지난 여행 <span>{tripGroups.past.length}</span></h3><TripCards trips={tripGroups.past} token={token} past /></section>}
      </div>}
    </section>
    <section aria-labelledby="favorites-title">
      <div className="section-heading"><div><h2 id="favorites-title">즐겨찾기</h2><p>나중에 다시 보고 싶은 장소</p></div><Link className="section-more" to="/explore">여행지 탐색</Link></div>
      {loading && <p className="data-message" role="status">즐겨찾기를 불러오고 있습니다.</p>}
      {error && <div className="data-message" role="alert">{error} <button type="button" onClick={() => void refresh()}>다시 시도</button></div>}
      {!loading && !error && favorites.length === 0 && <div className="my-empty-state my-empty-favorites"><strong>아직 저장한 장소가 없습니다</strong><p>마음에 드는 여행지를 발견하면 즐겨찾기에 담아 두세요.</p><Link className="ui-text-link" to="/explore">여행지 둘러보기 →</Link></div>}
      {favorites.length > 0 && <div className="favorite-list">{favorites.map((favorite) => <article className="favorite-row" key={favorite.place_id}>
        <div><h3><Link to={`/places/${favorite.external_content_id}`}>{favorite.name}</Link></h3><p>{categoryLabel(favorite.category)}{favorite.address ? ` · ${favorite.address}` : ''}</p></div>
        <button className="favorite-remove" type="button" onClick={() => remove(favorite.place_id, favorite.external_content_id, favorite.name, favorite.category, favorite.address)}>저장 취소</button>
      </article>)}</div>}
    </section>
  </main>
}
