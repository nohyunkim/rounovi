import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { TripMap } from '../components/TripMap'
import { SharedTripItems } from '../components/SharedTripItems'
import { ApiError, requestFailureMessage } from '../lib/api'
import { categoryLabel } from '../lib/categoryLabels'
import { dateLabel, dateRangeLabel } from '../lib/dateLabels'
import { getPublicTrip, type PublicTrip, type TripItem } from '../lib/trips'

export function SharedTripPage() {
  const { token = '' } = useParams()
  const [trip, setTrip] = useState<PublicTrip | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [day, setDay] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pdfBusy, setPdfBusy] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const load = useCallback(async () => {
    setLoading(true); setError(''); setNotFound(false)
    try { const data = await getPublicTrip(token); setTrip(data); setDay(data.start_date) }
    catch (cause) { setTrip(null); setNotFound(cause instanceof ApiError && cause.status === 404); setError(cause instanceof ApiError && cause.status === 404 ? '공유 링크가 없거나 중지되었습니다.' : requestFailureMessage(cause, '일정을 불러오지 못했습니다. 다시 시도해 주세요.')) }
    finally { setLoading(false) }
  }, [token])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (notFound) document.title = '공유 일정을 찾을 수 없습니다 | ROUNOVI'
    else if (trip) document.title = `${trip.title} | ROUNOVI`
  }, [notFound, trip])
  if (loading) return <main className="catalog-page"><p className="data-message" role="status">공유 일정을 불러오고 있습니다. 잠시만 기다려 주세요.</p></main>
  if (!trip) return <main className="not-found-page"><h1>{notFound ? '공유 일정을 찾을 수 없습니다' : '공유 일정을 열 수 없습니다'}</h1><p role="alert">{error}</p><div>{!notFound && <button className="ui-button ui-button-secondary" type="button" onClick={() => void load()}>다시 시도</button>}<Link className="ui-button ui-button-primary" to="/">홈으로</Link></div></main>
  const dates: string[] = []
  const cursor = new Date(`${trip.start_date}T12:00:00Z`)
  const end = new Date(`${trip.end_date}T12:00:00Z`)
  while (cursor <= end && dates.length < 62) { dates.push(cursor.toISOString().slice(0, 10)); cursor.setUTCDate(cursor.getUTCDate() + 1) }
  const items = trip.items.filter(item => item.visit_date === day).sort((a, b) => a.sort_order - b.sort_order)
  const mapItems: TripItem[] = items.map(item => ({ ...item, place_id: null, external_content_id: null }))
  const selected = items.find(item => item.id === selectedId) ?? null
  async function download() {
    if (!trip || pdfBusy) return
    setPdfBusy(true); setError('')
    try { const { createTripPdf, downloadTripPdf } = await import('../lib/tripPdf'); downloadTripPdf(await createTripPdf(trip), trip.title) }
    catch { setError('PDF를 만들지 못했습니다. 다시 시도해 주세요.') }
    finally { setPdfBusy(false) }
  }
  return <main className="trip-editor shared-trip">
    <div className="trip-editor-heading"><div><span className="trip-eyebrow">공유 여행 일정 · 읽기 전용</span><h1>{trip.title}</h1><p>{dateRangeLabel(trip.start_date, trip.end_date)}</p></div><button className="trip-primary" type="button" disabled={pdfBusy} onClick={() => void download()}>{pdfBusy ? 'PDF 생성 중…' : 'PDF 다운로드'}</button></div>
    {error && <p className="trip-feedback error" role="alert">{error}</p>}
    <div className="trip-columns">
      <nav className="trip-days" aria-label="여행 날짜"><h2>여행 날짜</h2><p>{dates.length}일 일정</p>{dates.map((date, index) => <button key={date} type="button" className={day === date ? 'active' : ''} onClick={() => { setDay(date); setSelectedId(null) }}><strong>{index + 1}일차</strong><span>{dateLabel(date)}</span><small>{trip.items.filter(item => item.visit_date === date).length}곳</small></button>)}</nav>
      <section className="trip-timeline"><div className="trip-panel-head"><h2>{dates.indexOf(day) + 1}일차 <small>{dateLabel(day)}</small></h2><span>{items.length}개 장소</span></div>
        {!items.length ? <p className="trip-empty">이 날짜에는 등록된 장소가 없습니다.</p> : <SharedTripItems items={items} selectedId={selectedId} onSelect={setSelectedId} />}
      </section>
      <aside className="trip-detail"><TripMap items={mapItems} selectedId={selectedId} onSelect={setSelectedId} /><div className="trip-place-detail">{selected ? <><h2>{selected.name}</h2><p>{categoryLabel(selected.category)}{selected.address ? ` · ${selected.address}` : ''}</p>{selected.description && <p>{selected.description}</p>}</> : <><h2>일정 지도</h2><p>장소를 선택하면 위치와 정보를 확인할 수 있습니다.</p></>}</div></aside>
    </div>
  </main>
}
