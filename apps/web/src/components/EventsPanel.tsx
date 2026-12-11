import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { listEvents, type TourismEvent } from '../lib/api'
import { ContentState } from './ContentState'
import { TourismPhoto } from './TourismPhoto'

function displayDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return `${year}. ${month}. ${day}.`
}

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

  if (state === 'loading') return <ContentState kind="loading" variant="list" title="축제·행사를 불러오는 중입니다." />
  if (state === 'error') return <ContentState kind="error" title="행사 정보를 불러오지 못했습니다." description="연결 상태를 확인하고 다시 시도해 주세요." onRetry={() => { setState('loading'); setRetry(value => value + 1) }} />
  if (items.length === 0) return <ContentState kind="empty" title="지금 표시할 축제·행사가 없습니다." description="공식 관광정보에 새 행사가 등록되면 이곳에 표시됩니다." />
  return <div className="event-grid">{items.map((event) => <Link className={`event-card${event.image ? '' : ' no-image'}`} key={event.content_id} to={`/places/${event.content_id}`}>
    {event.image && <div className="destination-image-wrap"><TourismPhoto image={event.image} alt="" /></div>}
    <div className="event-card-copy"><span className="event-status">{event.status === 'ongoing' ? '진행 중' : '예정'}</span><strong>{event.name}</strong><p>{displayDate(event.start_date)} – {displayDate(event.end_date)}</p>{event.address && <small>{event.address}</small>}{event.image && <small className="event-source">{event.image.credit} · {event.image.license_type}</small>}</div>
  </Link>)}</div>
}
