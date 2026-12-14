import { type FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ContentState } from '../components/ContentState'
import { TourismPhoto } from '../components/TourismPhoto'
import { listPlaces, type Place } from '../lib/api'

const regions = [
  { name: '제주', slug: 'jeju', image: '/images/jeju-hero-islands.jpg', credit: 'foto DIAL / Unsplash', description: '섬의 바람을 따라' },
  { name: '부산', slug: 'busan', image: '/images/busan-city-sea.jpg', credit: 'Neo Y / Unsplash', description: '바다와 도시 사이' },
  { name: '강릉', slug: 'gangneung', image: '/images/gangneung-pines.jpg', credit: 'Sekyung UM / Unsplash', description: '동해의 느린 아침' },
  { name: '경주', slug: 'gyeongju', image: '/images/gyeongju-architecture.jpg', credit: 'Laszlo Oveges / Unsplash', description: '시간을 걷는 여행' },
]
const themes = [
  { name: '자연', category: 'NA' }, { name: '문화', category: 'VE' },
  { name: '체험', category: 'EX' },
]

export function LandingPage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [places, setPlaces] = useState<Place[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'ROUNOVI | 국내 여행지 탐색과 일정 만들기'
    return () => { document.title = previousTitle }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    listPlaces({ category: 'NA', page_size: 12, sort: 'updated' }, controller.signal)
      .then(data => { setPlaces(data.items.filter(place => place.image).slice(0, 3)); setStatus('ready') })
      .catch(error => { if (error.name !== 'AbortError') setStatus('error') })
    return () => controller.abort()
  }, [retry])

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = query.trim()
    navigate(value ? `/places?q=${encodeURIComponent(value)}` : '/places')
  }

  return <main className="landing-page">
    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="landing-hero-copy">
        <p className="landing-overline">ROUNOVI · 국내 여행의 새로운 장면</p>
        <h1 id="landing-title">다음 여행의<br /><em>첫 장면</em>을 찾다</h1>
        <p className="landing-hero-lead">마음이 머무는 장소를 발견하고, 그곳으로 향하는 나만의 여행을 계획하세요.</p>
        <form className="landing-search" role="search" onSubmit={search}>
          <label className="sr-only" htmlFor="landing-query">관광지 검색</label>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.8" cy="10.8" r="6.6" /><path d="m16 16 5 5" /></svg>
          <input id="landing-query" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="지역이나 여행지 검색" />
          <button type="submit">검색</button>
        </form>
        <Link className="landing-plan-cta" to="/trips/new">나만의 여행 일정 만들기 <span aria-hidden="true">→</span></Link>
        <div className="landing-quick-links"><span>지금 떠나기 좋은 곳</span>{regions.map(region => <Link key={region.slug} to={`/regions/${region.slug}`}>{region.name}</Link>)}</div>
      </div>
      <figure className="landing-hero-image"><img src="/images/jeju-coast.jpg" alt="제주 성산일출봉과 바다" width="1600" height="1069" fetchPriority="high" /><figcaption>제주 성산일출봉 · Jake Mullins / Unsplash</figcaption></figure>
    </section>

    <div className="landing-paths" aria-label="여행 준비 바로가기">
      <Link to="/places"><strong>여행지 탐색</strong><span>지역과 테마로 장소 찾기</span><span aria-hidden="true">↗</span></Link>
      <Link to="/trips/new"><strong>일정 만들기</strong><span>장소를 날짜별로 정리하기</span><span aria-hidden="true">↗</span></Link>
      <Link to="/guides"><strong>여행 가이드</strong><span>테마별 장소와 준비 팁 보기</span><span aria-hidden="true">↗</span></Link>
    </div>

    <section className="landing-regions" aria-labelledby="landing-regions-title">
      <div className="landing-section-head"><div><p className="landing-overline">DESTINATIONS</p><h2 id="landing-regions-title">지역에서 시작하는 여행</h2><p>익숙한 도시도 다른 시선으로 만나보세요.</p></div><Link className="ui-text-link" to="/explore">여행지 탐색 <span aria-hidden="true">→</span></Link></div>
      <div className="landing-region-grid">{regions.map(region => <Link className="landing-region" key={region.slug} to={`/regions/${region.slug}`}><img src={region.image} alt={`${region.name} 여행 풍경`} loading="lazy" /><span className="landing-region-copy"><small>{region.description}</small><strong>{region.name}</strong></span><span className="landing-region-credit">{region.credit}</span></Link>)}</div>
    </section>

    <section className="landing-discover" aria-labelledby="landing-discover-title">
      <div className="landing-section-head"><div><p className="landing-overline">DISCOVER</p><h2 id="landing-discover-title">눈길이 머무는 장소</h2><p>사진 속 여행지를 살펴보고 다음 일정에 담아보세요.</p></div><Link className="ui-text-link" to="/places">모든 여행지 보기 <span aria-hidden="true">→</span></Link></div>
      {status === 'loading' && <ContentState kind="loading" variant="cards" title="여행지를 불러오는 중입니다." />}
      {status === 'error' && <ContentState kind="error" title="여행지 정보를 불러오지 못했습니다." onRetry={() => { setStatus('loading'); setRetry(value => value + 1) }} />}
      {status === 'ready' && (places.length ? <div className="landing-place-grid">{places.map(place => <Link className="landing-place" key={place.content_id} to={`/places/${place.content_id}`}><span className="landing-place-image"><TourismPhoto image={place.image} alt={place.name} /></span><span className="landing-place-info"><small>{place.address?.split(' ').slice(0, 2).join(' ') || place.category_name || '관광지'}</small><strong>{place.name}</strong><span>{place.category_name || place.address || '장소 정보 보기'}</span><span className="landing-photo-credit">{place.image?.credit} · {place.image?.license_type}</span></span></Link>)}</div> : <ContentState kind="empty" title="사진이 있는 장소를 표시할 수 없습니다." description="전체 관광지에서 다른 장소를 둘러보세요." />)}
    </section>

    <section className="landing-theme-section" aria-labelledby="landing-theme-title"><div><h2 id="landing-theme-title">어떤 여행을 떠나고 싶나요?</h2><p>관심 있는 테마에서 장소를 찾아보세요.</p></div><div className="landing-theme-links">{themes.map(theme => <Link key={theme.category} to={`/places?category=${theme.category}`}>{theme.name}<span aria-hidden="true">→</span></Link>)}</div></section>

    <section className="landing-journey" aria-labelledby="landing-journey-title"><div className="landing-journey-inner"><div className="landing-journey-copy"><h2 id="landing-journey-title">찾은 장소를 여행 일정으로</h2><p>가고 싶은 장소를 담고, 날짜와 방문 순서에 맞춰 정리하세요. 완성한 일정은 링크로 공유하거나 PDF로 저장할 수 있습니다.</p><Link className="ui-button ui-button-primary" to="/trips/new">여행 일정 만들기</Link></div><figure className="landing-journey-image"><img src="/images/trip-camping.jpg" alt="바닷가 캠핑 풍경" width="1400" height="933" loading="lazy" /><figcaption>Hasse Lossius / Unsplash</figcaption></figure></div></section>
  </main>
}
