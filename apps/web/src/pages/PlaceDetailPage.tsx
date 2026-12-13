import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ContentState } from '../components/ContentState'
import { AddPlaceToTrip } from '../components/AddPlaceToTrip'
import { FavoriteButton } from '../components/FavoriteButton'
import { TourismPhoto } from '../components/TourismPhoto'
import { getPlace, listEvents, type Place, type TourismEvent } from '../lib/api'

const PlaceLocationMap = lazy(() => import('../components/PlaceLocationMap').then(module => ({ default: module.PlaceLocationMap })))

const usageLabels: Record<string, string> = {
  usetime: '이용 시간', restdate: '쉬는 날', usefee: '이용 요금', infocenter: '문의',
  parking: '주차', usetimeculture: '이용 시간', restdateculture: '쉬는 날', opentimefood: '영업 시간',
}

function descriptionParagraphs(description: string): string[] {
  const cleaned = description.replace(/\s*[▲•]\s*/g, '\n• ').replace(/\r/g, '\n')
  const sentences = cleaned.split(/\n+|(?<=[.!?])\s+(?=[가-힣A-Z“"•])/).map(part => part.trim()).filter(Boolean)
  const paragraphs: string[] = []
  for (let index = 0; index < sentences.length; index += 2) paragraphs.push(sentences.slice(index, index + 2).join(' '))
  return paragraphs
}

function displayDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return `${year}. ${month}. ${day}.`
}

export function PlaceDetailPage() {
  const { id = '' } = useParams()
  const [place, setPlace] = useState<Place | null>(null)
  const [period, setPeriod] = useState<TourismEvent | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState('loading')
    setPeriod(null)
    getPlace(id, controller.signal)
      .then(data => {
        setPlace(data)
        setState('ready')
        if (data.category === 'EV') {
          void listEvents(undefined, controller.signal, 30)
            .then(result => setPeriod(result.items.find(event => event.content_id === data.content_id) || null))
            .catch(() => { /* Period is optional when the listing is unavailable. */ })
        }
      })
      .catch(error => { if (error.name !== 'AbortError') setState('error') })
    return () => controller.abort()
  }, [id, retry])

  useEffect(() => {
    if (!place || state !== 'ready') return
    const previousTitle = document.title
    document.title = `${place.name} | ROUNOVI`
    return () => { document.title = previousTitle }
  }, [place, state])

  const isEvent = place?.category === 'EV'
  const backHref = isEvent ? '/events' : '/places'
  const backLabel = isEvent ? '축제·행사' : '여행지 탐색'
  const addressRegion = place?.address?.split(' ')[0]
  const usage = place?.usage ? Object.entries(place.usage).filter(([, value]) => value.trim()) : []

  return <main className="place-page">
    <div className="place-page-inner">
      <Link className="place-back-link" to={backHref}><span aria-hidden="true">←</span> {backLabel}</Link>
      {state === 'loading' && <ContentState kind="loading" variant="detail" title="장소 정보를 불러오는 중입니다." />}
      {state === 'error' && <ContentState kind="error" title="장소 정보를 불러오지 못했습니다." description="연결 상태를 확인하고 다시 시도해 주세요." onRetry={() => setRetry(value => value + 1)} />}
      {state === 'ready' && place && <>
        <header className="place-heading">
          <div className="place-heading-copy"><p className="place-category">{place.category_name || '관광 정보'}{addressRegion && <><span aria-hidden="true"> / </span>{addressRegion}</>}</p><h1>{place.name}</h1>{place.address && <p className="place-heading-address">{place.address}</p>}</div>
          <div className="place-heading-actions"><FavoriteButton place={place} showLabel className="detail-favorite-button" /><AddPlaceToTrip place={place} /></div>
        </header>
        {place.image ? <figure className="place-hero-photo"><TourismPhoto image={place.image} alt={place.name} loading="eager" /><figcaption>{place.image.credit} · {place.image.license_type}</figcaption></figure>
          : <div className="place-photo-unavailable"><TourismPhoto image={null} alt="" /></div>}
        <div className="place-content-grid">
          <section className="place-introduction" aria-labelledby="place-introduction-title"><p className="place-section-label">여행지 이야기</p><h2 id="place-introduction-title">이곳에 대해</h2>
            {place.description ? descriptionParagraphs(place.description).map((paragraph, index) => <p key={index}>{paragraph}</p>) : <p>제공된 소개가 없습니다.</p>}
          </section>
          <aside className="place-facts" aria-label="방문 정보"><h2>방문 정보</h2><dl>
            {period && <div><dt>행사 기간</dt><dd>{displayDate(period.start_date)} – {displayDate(period.end_date)}<small>{period.status === 'ongoing' ? '진행 중' : '예정'}</small></dd></div>}
            {place.address && <div><dt>주소</dt><dd>{place.address}</dd></div>}
            {usage.map(([key, value]) => <div key={key}><dt>{usageLabels[key] || '추가 안내'}</dt><dd>{value}</dd></div>)}
          </dl>{!place.address && !period && usage.length === 0 && <p>제공된 방문 정보가 없습니다.</p>}</aside>
        </div>
        {place.latitude !== null && place.longitude !== null && <section className="place-location" aria-labelledby="place-location-title"><div><p className="place-section-label">찾아가기</p><h2 id="place-location-title">위치</h2><p>{place.address || '지도에서 장소 위치를 확인하세요.'}</p></div><Suspense fallback={<div className="place-map-loading" role="status">지도를 불러오는 중입니다.</div>}><PlaceLocationMap latitude={place.latitude} longitude={place.longitude} name={place.name} /></Suspense></section>}
        <p className="place-source-note">정보 출처: {place.source}{place.image && ` · 사진: ${place.image.credit} (${place.image.license_type})`}</p>
      </>}
    </div>
  </main>
}
