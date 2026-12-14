import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { PlaceCard } from '../components/PlaceCard'
import { ContentState } from '../components/ContentState'
import { getRegion, listPlaces, type Place, type Region } from '../lib/api'

const regionPhotos: Record<string, { image: string; credit: string }> = {
  jeju: { image: '/images/jeju-hero-islands.jpg', credit: 'foto DIAL / Unsplash' },
  busan: { image: '/images/busan-city-sea.jpg', credit: 'Neo Y / Unsplash' },
  gangneung: { image: '/images/gangneung-pines.jpg', credit: 'Sekyung UM / Unsplash' },
  gyeongju: { image: '/images/gyeongju-architecture.jpg', credit: 'Laszlo Oveges / Unsplash' },
}

export function RegionPage() {
  const { slug = '' } = useParams()
  const [region, setRegion] = useState<Region | null>(null)
  const [places, setPlaces] = useState<Place[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setState('loading')
    Promise.all([getRegion(slug, controller.signal), listPlaces({ region: slug, page_size: 8 }, controller.signal)])
      .then(([regionData, placeData]) => { setRegion(regionData); setPlaces(placeData.items); setState('ready') })
      .catch((error) => { if (error.name !== 'AbortError') setState('error') })
    return () => controller.abort()
  }, [slug, retry])
  useEffect(() => {
    if (region && state === 'ready') document.title = `${region.name} 여행지 | ROUNOVI`
  }, [region, state])
  return <main className="catalog-page region-page">
    <Link className="back-link" to="/places">← 여행지 탐색</Link>
    {state === 'loading' && <ContentState kind="loading" variant="detail" title="지역 정보를 불러오는 중입니다." />}
    {state === 'error' && <ContentState kind="error" title="지역 정보를 불러오지 못했습니다." onRetry={() => { setState('loading'); setRetry(value => value + 1) }} />}
    {state === 'ready' && region && <>
      <header className={`region-heading${regionPhotos[slug] ? ' has-photo' : ''}`} style={regionPhotos[slug] ? { backgroundImage: `linear-gradient(90deg, rgba(13, 30, 28, .76), rgba(13, 30, 28, .08)), url("${regionPhotos[slug].image}")` } : undefined}><span>여행지 탐색 / 지역</span><h1>{region.name}</h1><p>{region.introduction}</p>{regionPhotos[slug] && <small className="region-photo-credit">{regionPhotos[slug].credit}</small>}</header>
      <div className="section-heading"><div><h2>{region.name}의 여행지</h2><p>한국관광공사 관광정보를 바탕으로 소개합니다.</p></div><Link className="section-more" to={`/places?region=${slug}`}>전체보기 →</Link></div>
      {places.length ? <div className="destination-grid">{places.map((place) => <PlaceCard key={place.content_id} place={place} />)}</div> : <ContentState kind="empty" title="현재 표시할 관광지가 없습니다." />}
    </>}
  </main>
}
