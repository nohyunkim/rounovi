import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { useFavorites } from '../auth/FavoritesContext'
import { TripMap } from '../components/TripMap'
import { TripSharingControls } from '../components/TripSharingControls'
import { getPlace, listPlaces, requestFailureMessage, type Place } from '../lib/api'
import { categoryLabel } from '../lib/categoryLabels'
import { dateLabel, dateRangeLabel } from '../lib/dateLabels'
import { LatestRequest } from '../lib/latestRequest'
import { addTripItem, deleteTripItem, getTrip, orderTripItems, updateTrip, type Trip } from '../lib/trips'

function daysBetween(start: string, end: string): string[] {
  const days: string[] = []
  const cursor = new Date(`${start}T12:00:00Z`)
  const last = new Date(`${end}T12:00:00Z`)
  while (cursor <= last && days.length < 62) {
    days.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return days
}

export function TripEditorPage() {
  const { id = '' } = useParams()
  const { session } = useAuth()
  const { favorites } = useFavorites()
  const [trip, setTrip] = useState<Trip | null>(null)
  const [day, setDay] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [keyword, setKeyword] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [searching, setSearching] = useState(false)
  const [searchDone, setSearchDone] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [searchedKeyword, setSearchedKeyword] = useState('')
  const searchRequest = useRef(new LatestRequest<Place[]>())
  const [source, setSource] = useState<'search' | 'favorites'>('search')
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const dragId = useRef<string | null>(null)
  const token = session?.access_token ?? ''

  const refresh = useCallback(async () => {
    if (!token || !id) return
    setLoading(true); setError('')
    try {
      const data = await getTrip(id, token)
      setTrip(data); setDay(previous => previous && previous >= data.start_date && previous <= data.end_date ? previous : data.start_date)
      setTitle(data.title); setStart(data.start_date); setEnd(data.end_date)
    } catch (cause) { setError(requestFailureMessage(cause, '여행을 불러오지 못했습니다. 주소와 로그인 상태를 확인해 주세요.')) }
    finally { setLoading(false) }
  }, [id, token])
  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => {
    searchRequest.current = new LatestRequest<Place[]>()
    return () => searchRequest.current.dispose()
  }, [])
  useEffect(() => {
    if (!notice || notice === '저장 중…') return
    const timer = window.setTimeout(() => setNotice(''), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])
  const dates = trip ? daysBetween(trip.start_date, trip.end_date) : []
  const items = trip?.items.filter(item => item.visit_date === day).sort((a, b) => a.sort_order - b.sort_order) ?? []
  const selected = items.find(item => item.id === selectedId) ?? null
  const selectItem = useCallback((itemId: string) => setSelectedId(itemId), [])

  async function save(action: () => Promise<Trip>, success: string, optimistic?: Trip): Promise<boolean> {
    if (busyRef.current) return false
    busyRef.current = true; setBusy(true); setError(''); setNotice('저장 중…')
    const previous = trip
    if (optimistic) setTrip(optimistic)
    try { setTrip(await action()); setNotice(success); return true }
    catch (cause) { if (previous) setTrip(previous); setError(cause instanceof Error && cause.name === 'TimeoutError' ? '저장 결과를 확인하지 못했습니다. 다시 저장하기 전에 일정을 새로고침해 상태를 확인해 주세요.' : requestFailureMessage(cause, '저장하지 못했습니다. 다시 시도해 주세요.')); setNotice(''); return false }
    finally { busyRef.current = false; setBusy(false) }
  }

  async function search() {
    const query = keyword.trim()
    if (!query || (searching && query === searchedKeyword)) return
    setSearchedKeyword(query)
    await searchRequest.current.run(
      signal => listPlaces({ keyword: query, page_size: 12 }, signal).then(page => page.items),
      {
        start: () => { setSearching(true); setSearchDone(false); setResults([]); setSearchError('') },
        success: places => { setResults(places); setSearchDone(true) },
        failure: cause => setSearchError(requestFailureMessage(cause, '여행지 검색에 실패했습니다. 다시 시도해 주세요.')),
        finish: () => setSearching(false),
      },
    )
  }
  function changeKeyword(value: string) {
    searchRequest.current.cancel()
    setKeyword(value)
    setResults([])
    setSearchDone(false)
    setSearchError('')
    setSearching(false)
  }
  async function addPlace(place: Place | { db_id: string; content_id: string }) {
    if (!trip || busyRef.current) return
    const targetDay = day
    const placeId = place.db_id || (await getPlace(place.content_id).then(detail => detail.db_id).catch(() => null))
    if (!placeId) { setError('여행지를 저장할 수 없습니다. 잠시 후 다시 시도해 주세요.'); return }
    await save(() => addTripItem(trip.id, placeId, targetDay, token), '장소를 추가했습니다.')
  }
  function reorder(from: string, to: string) {
    if (!trip || from === to || busyRef.current) return
    const fromIndex = items.findIndex(item => item.id === from)
    const toIndex = items.findIndex(item => item.id === to)
    if (fromIndex < 0 || toIndex < 0) return
    const reordered = [...items]
    reordered.splice(toIndex, 0, reordered.splice(fromIndex, 1)[0])
    const ids = reordered.map(item => item.id)
    const optimistic = { ...trip, items: [...trip.items.filter(item => item.visit_date !== day), ...reordered.map((item, index) => ({ ...item, sort_order: index }))] }
    void save(() => orderTripItems(trip.id, day, ids, token), '순서를 저장했습니다.', optimistic)
  }
  function pointerDrop(event: PointerEvent<HTMLButtonElement>) {
    const from = dragId.current
    dragId.current = null
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-item-id]')?.getAttribute('data-item-id')
    if (from && target) reorder(from, target)
  }
  if (loading) return <main className="catalog-page"><p className="data-message" role="status">여행을 불러오고 있습니다.</p></main>
  if (!trip) return <main className="catalog-page"><p className="data-message" role="alert">{error || '여행을 찾을 수 없습니다.'} <button type="button" onClick={() => void refresh()}>다시 시도</button></p><Link className="ui-text-link" to="/my-trips">내 여행으로 돌아가기</Link></main>
  return <main className="trip-editor">
    <Link className="back-link" to="/my-trips">‹ 내 여행</Link>
    <div className="trip-editor-heading"><div><span className="trip-eyebrow">여행 일정 편집</span><h1>{trip.title} <button className="trip-edit-title" type="button" onClick={() => setEditing(value => !value)} aria-label="여행 정보 수정" aria-expanded={editing}>✎</button></h1><p>{dateRangeLabel(trip.start_date, trip.end_date)}</p></div></div>
    <TripSharingControls trip={trip} accessToken={token} />
    <div className="trip-mobile-shortcuts"><a className="trip-primary" href="#trip-add">+ 장소 추가하기</a><span>현재 날짜에 장소를 추가합니다.</span></div>
    {editing && <form className="trip-edit-form" onSubmit={event => { event.preventDefault(); if (!title.trim() || start > end) { setError('제목과 올바른 여행 날짜를 입력해 주세요.'); return } void save(() => updateTrip(trip.id, { title: title.trim(), start_date: start, end_date: end }, token), '여행 정보를 저장했습니다.').then(saved => { if (saved) setEditing(false) }) }}>
      <label>여행 제목<input value={title} onChange={e => setTitle(e.target.value)} maxLength={200} required /></label><label>시작 날짜<input type="date" value={start} onChange={e => setStart(e.target.value)} required /></label><label>종료 날짜<input type="date" value={end} min={start} onChange={e => setEnd(e.target.value)} required /></label><button type="submit" disabled={busy} className="trip-primary">저장</button><button type="button" className="trip-secondary" onClick={() => { setTitle(trip.title); setStart(trip.start_date); setEnd(trip.end_date); setEditing(false); setError('') }}>취소</button></form>}
    {error && <p className="trip-feedback error" role="alert">{error}</p>}{notice && <p className="trip-feedback" role="status">{notice}</p>}
    <div className="trip-columns">
      <aside className="trip-days"><h2>여행 날짜</h2><p>{dates.length}일 일정</p>{dates.map((date, index) => <button key={date} type="button" className={day === date ? 'active' : ''} onClick={() => { setDay(date); setSelectedId(null) }}><strong>{index + 1}일차</strong><span>{dateLabel(date)}</span><small>{trip.items.filter(item => item.visit_date === date).length}곳</small></button>)}</aside>
      <section className="trip-timeline"><div className="trip-panel-head"><h2>{dates.indexOf(day) + 1}일차 <small>{dateLabel(day)}</small></h2><span>{items.length}개 장소</span></div>
        {items.length === 0 ? <p className="trip-empty">아직 등록한 장소가 없습니다.<br />검색이나 즐겨찾기에서 추가해 보세요.</p> : <ol className="trip-item-list">{items.map((item, index) => <li key={item.id} data-item-id={item.id} className={selectedId === item.id ? 'selected' : ''}>
          <button className="trip-order-handle" type="button" aria-label={`${item.name} 드래그하여 순서 변경`} onPointerDown={event => { dragId.current = item.id; event.currentTarget.setPointerCapture(event.pointerId) }} onPointerUp={pointerDrop} onPointerCancel={() => { dragId.current = null }}>☰</button>
          <button className="trip-item-main" type="button" onClick={() => setSelectedId(item.id)}><b>{index + 1}</b><span><strong>{item.name}</strong><small>{categoryLabel(item.category)}{item.address ? ` · ${item.address}` : ''}</small></span></button>
          <div className="trip-item-actions"><button type="button" disabled={busy || index === 0} onClick={() => reorder(item.id, items[index - 1].id)} aria-label={`${item.name} 위로 이동`}>↑</button><button type="button" disabled={busy || index === items.length - 1} onClick={() => reorder(item.id, items[index + 1].id)} aria-label={`${item.name} 아래로 이동`}>↓</button><button type="button" disabled={busy} onClick={() => void save(() => deleteTripItem(trip.id, item.id, token), '장소를 삭제했습니다.')} aria-label={`${item.name} 삭제`}>×</button></div>
        </li>)}</ol>}
        <div className="trip-add" id="trip-add"><h3>장소 추가</h3><div className="trip-source-tabs"><button type="button" className={source === 'search' ? 'active' : ''} onClick={() => setSource('search')}>여행지 검색</button><button type="button" className={source === 'favorites' ? 'active' : ''} onClick={() => setSource('favorites')}>즐겨찾기</button></div>
          {source === 'search' ? <><form onSubmit={event => { event.preventDefault(); void search() }} className="trip-search"><input value={keyword} onChange={e => changeKeyword(e.target.value)} placeholder="여행지 이름 검색" aria-label="여행지 이름" /><button type="submit" disabled={searching && keyword.trim() === searchedKeyword}>{searching ? '검색 중…' : '검색'}</button></form>{searching && <p role="status" className="trip-search-status">여행지를 찾는 중입니다. 잠시만 기다려 주세요.</p>}{searchError && <p role="alert" className="trip-feedback error">{searchError} <button type="button" onClick={() => void search()}>다시 시도</button></p>}{searchDone && results.length === 0 && <p>검색 결과가 없습니다.</p>}{results.map(place => <div className="trip-result" key={place.content_id}><span><strong>{place.name}</strong><small>{place.address || categoryLabel(place.category)}</small></span><button type="button" disabled={busy || items.some(item => item.external_content_id === place.content_id)} onClick={() => void addPlace(place)}>추가</button></div>)}</> : favorites.length ? favorites.map(place => <div className="trip-result" key={place.place_id}><span><strong>{place.name}</strong><small>{place.address || categoryLabel(place.category)}</small></span><button type="button" disabled={busy || items.some(item => item.place_id === place.place_id)} onClick={() => void addPlace({ db_id: place.place_id, content_id: place.external_content_id })}>추가</button></div>) : <p>저장한 즐겨찾기가 없습니다. <Link to="/explore">여행지 탐색</Link></p>}
        </div>
      </section>
      <aside className="trip-detail"><TripMap items={items} selectedId={selectedId} onSelect={selectItem} />{selected ? <div className="trip-place-detail"><h2>{selected.name}</h2><p>{categoryLabel(selected.category)}{selected.address ? ` · ${selected.address}` : ''}</p>{selected.description && <p>{selected.description}</p>}{selected.external_content_id && <Link to={`/places/${selected.external_content_id}`}>여행지 상세 보기 →</Link>}</div> : <div className="trip-place-detail"><h2>장소 정보</h2><p>장소를 선택하면 위치와 정보를 확인할 수 있습니다.</p></div>}</aside>
    </div>
  </main>
}
