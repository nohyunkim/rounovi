import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { FavoriteButton } from '../components/FavoriteButton'
import { TourismPhoto } from '../components/TourismPhoto'
import { getPlace, type Place } from '../lib/api'

const usageLabels: Record<string, string> = {
  usetime: '이용 시간', restdate: '쉬는 날', usefee: '이용 요금', infocenter: '문의',
  parking: '주차', usetimeculture: '이용 시간', restdateculture: '쉬는 날', opentimefood: '영업 시간',
}

export function PlaceDetailPage() {
  const { id = '' } = useParams()
  const [place, setPlace] = useState<Place | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState('loading')
    getPlace(id, controller.signal)
      .then((data) => { setPlace(data); setState('ready') })
      .catch((error) => { if (error.name !== 'AbortError') setState('error') })
    return () => controller.abort()
  }, [id, retry])

  return <main className="catalog-page place-detail-page">
    <Link className="back-link" to="/places">여행지 목록으로</Link>
    {state === 'loading' && <p className="data-message" role="status">관광지 정보를 불러오는 중입니다.</p>}
    {state === 'error' && <div className="data-message" role="alert">관광지 정보를 불러오지 못했습니다. <button type="button" onClick={() => setRetry(retry + 1)}>다시 시도</button></div>}
    {state === 'ready' && place && <>
      <div className="place-detail-layout">
        <div className="place-detail-image"><TourismPhoto image={place.image} alt={place.name} /></div>
        <div className="place-detail-copy">
          <span className="detail-tag">{place.category_name || '관광 정보'}</span>
          <h1>{place.name}</h1>
          <p>{place.description || '제공된 소개가 없습니다.'}</p>
          {place.address && <dl><dt>주소</dt><dd>{place.address}</dd></dl>}
          {place.latitude !== null && place.longitude !== null && <dl><dt>좌표</dt><dd>{place.latitude}, {place.longitude}</dd></dl>}
          <FavoriteButton place={place} className="detail-favorite-button" />
        </div>
      </div>
      {place.usage && <section className="detail-usage"><h2>이용 정보</h2><dl>{Object.entries(place.usage).map(([key, value]) =>
        <div key={key}><dt>{usageLabels[key] || key}</dt><dd>{value}</dd></div>,
      )}</dl></section>}
      <p className="source-note">정보 출처: {place.source}{place.image && ` · 이미지: ${place.image.credit} (${place.image.license_type})`}</p>
    </>}
  </main>
}
