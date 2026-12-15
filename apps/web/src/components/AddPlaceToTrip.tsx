import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import type { Place } from '../lib/api'
import { addTripItem, listTrips, type Trip } from '../lib/trips'

export function AddPlaceToTrip({ place }: { place: Place }) {
  const { session } = useAuth()
  const [open, setOpen] = useState(false)
  const [trips, setTrips] = useState<Trip[]>([])
  const [tripId, setTripId] = useState('')
  const [day, setDay] = useState('')
  const [loading, setLoading] = useState(false)
  const [listError, setListError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [messageIsError, setMessageIsError] = useState(false)
  const currentTrip = trips.find(trip => trip.id === tripId)
  const duplicate = currentTrip?.items.some(item => item.external_content_id === place.content_id && item.visit_date === day)
  useEffect(() => {
    if (!open || !session) return
    let active = true
    setLoading(true)
    setListError(false)
    listTrips(session.access_token).then(data => {
      if (!active) return
      setTrips(data)
      setTripId(data[0]?.id ?? '')
      setDay(data[0]?.start_date ?? '')
    }).catch(() => { if (active) setListError(true) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [open, session, retry])
  async function add() {
    if (!currentTrip || !place.db_id || !session || busy || duplicate) return
    setBusy(true); setMessage(''); setMessageIsError(false)
    try {
      await addTripItem(currentTrip.id, place.db_id, day, session.access_token)
      setMessage('일정에 장소를 추가했습니다.')
      setTrips(await listTrips(session.access_token))
    } catch { setMessageIsError(true); setMessage('장소를 추가하지 못했습니다. 다시 시도해 주세요.') }
    finally { setBusy(false) }
  }
  if (!session) return <Link className="ui-button ui-button-primary" to={`/auth/login?returnTo=${encodeURIComponent(`/places/${place.content_id}`)}`}>로그인하고 일정에 담기</Link>
  return <div className="place-trip-action" onKeyDown={event => { if (event.key === 'Escape') setOpen(false) }}>
    <button className="ui-button ui-button-primary" type="button" onClick={() => setOpen(value => !value)} aria-expanded={open}>일정에 담기</button>
    {open && <div className="place-trip-picker">
      {loading ? <p role="status">일정을 불러오는 중입니다. 잠시만 기다려 주세요.</p> : listError ? <p role="alert">일정 목록을 불러오지 못했습니다. <button type="button" onClick={() => setRetry(value => value + 1)}>다시 시도</button></p> : trips.length ? <>
        <label>여행 일정<select value={tripId} onChange={event => { const next = trips.find(trip => trip.id === event.target.value); setTripId(event.target.value); setDay(next?.start_date ?? '') }}>{trips.map(trip => <option key={trip.id} value={trip.id}>{trip.title}</option>)}</select></label>
        <label>방문 날짜<input type="date" min={currentTrip?.start_date} max={currentTrip?.end_date} value={day} onChange={event => setDay(event.target.value)} /></label>
        <button className="ui-button ui-button-secondary" type="button" disabled={busy || duplicate || !place.db_id} onClick={() => void add()}>{duplicate ? '이미 담은 장소' : busy ? '추가 중…' : '이 날짜에 추가'}</button>
      </> : <p>아직 만든 일정이 없습니다. <Link to="/trips/new">새 일정 만들기 →</Link></p>}
      {message && <p className={messageIsError ? 'trip-feedback error' : 'trip-feedback'} role={messageIsError ? 'alert' : 'status'}>{message}</p>}
    </div>}
  </div>
}
