import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { TripMap } from '../components/TripMap'
import { ApiError } from '../lib/api'
import { getPublicTrip, type PublicTrip, type TripItem } from '../lib/trips'

export function SharedTripPage() {
  const { token = '' } = useParams()
  const [trip, setTrip] = useState<PublicTrip | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [day, setDay] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pdfBusy, setPdfBusy] = useState(false)
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { const data = await getPublicTrip(token); setTrip(data); setDay(data.start_date) }
    catch (cause) { setTrip(null); setError(cause instanceof ApiError && cause.status === 404 ? '공유 링크가 없거나 중지되었습니다.' : '일정을 불러오지 못했습니다. 다시 시도해 주세요.') }
    finally { setLoading(false) }
  }, [token])
  useEffect(() => { void load() }, [load])
  if (loading) return <main className="catalog-page"><p className="data-message" role="status">공유 일정을 불러오고 있습니다.</p></main>
  if (!trip) return <main className="catalog-page"><p className="data-message" role="alert">{error} <button onClick={() => void load()}>다시 시도</button></p><Link to="/">홈으로</Link></main>
  const dates: string[] = []
  const cursor = new Date(`${trip.start_date}T12:00:00Z`)
  const end = new Date(`${trip.end_date}T12:00:00Z`)
  while (cursor <= end && dates.length < 62) { dates.push(cursor.toISOString().slice(0, 10)); cursor.setUTCDate(cursor.getUTCDate() + 1) }
  const items = trip.items.filter(item => item.visit_date === day).sort((a, b) => a.sort_order - b.sort_order)
  const mapItems: TripItem[] = items.map(item => ({ ...item, place_id: null, external_content_id: null }))
  async function download() {
    if (!trip || pdfBusy) return
    setPdfBusy(true); setError('')
    try { const { createTripPdf, downloadTripPdf } = await import('../lib/tripPdf'); downloadTripPdf(await createTripPdf(trip), trip.title) }
    catch { setError('PDF를 만들지 못했습니다. 다시 시도해 주세요.') }
    finally { setPdfBusy(false) }
  }
  return <main className="trip-editor shared-trip">
    <div className="trip-editor-heading"><div><span className="trip-eyebrow">공유 여행 일정 · 읽기 전용</span><h1>{trip.title}</h1><p>{trip.start_date} ~ {trip.end_date}</p></div><button className="trip-primary" disabled={pdfBusy} onClick={() => void download()}>{pdfBusy ? 'PDF 생성 중…' : 'PDF 다운로드'}</button></div>
    {error && <p className="trip-feedback error" role="alert">{error}</p>}
    <div className="trip-columns">
      <nav className="trip-days" aria-label="여행 날짜"><h2>여행 날짜</h2><p>{dates.length}일 일정</p>{dates.map((date, index) => <button key={date} className={day === date ? 'active' : ''} onClick={() => { setDay(date); setSelectedId(null) }}><strong>Day {index + 1}</strong><span>{date}</span><small>{trip.items.filter(item => item.visit_date === date).length}곳</small></button>)}</nav>
      <section className="trip-timeline"><div className="trip-panel-head"><h2>Day {dates.indexOf(day) + 1} <small>{day}</small></h2><span>{items.length}개 장소</span></div>
        {!items.length ? <p className="trip-empty">이 날짜에는 등록된 장소가 없습니다.</p> : <ol className="trip-item-list">{items.map((item, index) => <li key={item.id} className={selectedId === item.id ? 'selected' : ''}><button className="trip-item-main" onClick={() => setSelectedId(item.id)}><b>{index + 1}</b><span><strong>{item.name}</strong><small>{item.category || '관광지'}{item.address ? ` · ${item.address}` : ''}</small></span></button>{item.image_url && <figure className="shared-place-image"><img src={item.image_url} alt={item.name} loading="lazy" referrerPolicy="no-referrer" />{item.image_credit && <figcaption>{item.image_credit}</figcaption>}</figure>}{item.description && <p className="shared-place-description">{item.description}</p>}</li>)}</ol>}
      </section>
      <aside className="trip-detail"><TripMap items={mapItems} selectedId={selectedId} onSelect={setSelectedId} /><div className="trip-place-detail"><h2>일정 지도</h2><p>장소를 선택하면 지도 위치를 확인할 수 있습니다.</p></div></aside>
    </div>
  </main>
}
