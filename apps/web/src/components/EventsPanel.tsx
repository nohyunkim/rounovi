import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { listEvents, type TourismEvent } from '../lib/api'
import { TourismPhoto } from './TourismPhoto'

export function EventsPanel({ compact = false }: { compact?: boolean }) {
  const [items, setItems] = useState<TourismEvent[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    listEvents(undefined, controller.signal, compact ? 3 : 12)
      .then((data) => { setItems(data.items); setState('ready') })
      .catch((error) => { if (error.name !== 'AbortError') setState('error') })
    return () => controller.abort()
  }, [compact, retry])

  if (state === 'loading') return <p className="data-message" role="status">축제·행사를 불러오는 중입니다.</p>
  if (state === 'error') return <div className="data-message" role="alert">행사 정보를 불러오지 못했습니다. <button type="button" onClick={() => { setState('loading'); setRetry(retry + 1) }}>다시 시도</button></div>
  if (items.length === 0) return <div className="events-empty"><span className="events-empty-mark" aria-hidden="true">✦</span><div><strong>현재 표시할 축제·행사가 없습니다.</strong><p>공식 관광정보에 새 행사가 등록되면 이곳에 표시됩니다.</p></div></div>
  return <div className="event-grid">{items.map((event) => <Link className="event-card" key={event.content_id} to={`/places/${event.content_id}`}>
    <div className="destination-image-wrap"><TourismPhoto image={event.image} alt="" /></div>
    <div><strong>{event.name}</strong><p>{event.start_date} ~ {event.end_date}</p><span>{event.status === 'ongoing' ? '진행 중' : '예정'}</span><small>{event.source}{event.image && ` · ${event.image.license_type}`}</small></div>
  </Link>)}</div>
}
