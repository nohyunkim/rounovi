import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ContentState } from '../components/ContentState'
import { EventsPanel } from '../components/EventsPanel'
import { PlaceCard } from '../components/PlaceCard'
import { listPlaces, type Place } from '../lib/api'

const regions = [
  { name: '제주', slug: 'jeju' },
  { name: '부산', slug: 'busan' },
  { name: '강릉', slug: 'gangneung' },
  { name: '경주', slug: 'gyeongju' },
] as const

export function getSearchDestination(query: string) {
  const trimmed = query.trim()
  return trimmed ? `/places?q=${encodeURIComponent(trimmed)}` : '/places'
}

function SearchIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.8" cy="10.8" r="6.6" /><path d="m16 16 5 5" /></svg>
}

function TravelSearch() {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    navigate(getSearchDestination(query))
  }
  return <form className="travel-search" role="search" onSubmit={handleSubmit}>
    <label className="sr-only" htmlFor="travel-query">여행지, 지역, 관광지 검색</label>
    <span className="travel-search-icon"><SearchIcon /></span>
    <input id="travel-query" name="q" type="search" autoComplete="off" placeholder="여행지, 지역, 관광지를 검색해보세요" value={query} onChange={(event) => setQuery(event.target.value)} />
    <button type="submit">검색</button>
  </form>
}

export function ExplorePage() {
  const [places, setPlaces] = useState<Place[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    listPlaces({ category: 'NA', page_size: 12, sort: 'updated' }, controller.signal)
      .then((data) => { setPlaces([...data.items.filter(place => place.image), ...data.items.filter(place => !place.image)].slice(0, 4)); setState('ready') })
      .catch((error) => { if (error.name !== 'AbortError') setState('error') })
    return () => controller.abort()
  }, [retry])

  return <main className="explore-page">
    <section className="explore-hero" aria-labelledby="explore-title">
      <div className="explore-hero-content">
        <span className="explore-eyebrow">DESTINATION FINDER</span>
        <h1 id="explore-title">가고 싶은 곳을<br />더 빠르게 찾아보세요</h1>
        <p>장소 이름으로 검색하거나 지역과 테마를 골라 여행지를 좁혀보세요.</p>
        <TravelSearch />
        <div className="explore-category-links" aria-label="테마별 여행지"><Link to="/places?category=NA">자연관광</Link><Link to="/places?category=VE">문화관광</Link><Link to="/places?category=EX">체험관광</Link><Link to="/places">모든 여행지 →</Link></div>
        <div className="popular-regions" aria-label="지역 바로가기">
          <span>지역 바로가기</span>
          {regions.map((region) => <Link key={region.slug} to={`/regions/${region.slug}`}>{region.name}</Link>)}
        </div>
      </div>
    </section>

    <div className="explore-content">
      <section className="destination-section" aria-labelledby="destinations-title">
        <div className="section-heading"><div>
          <h2 id="destinations-title">자연 풍경부터 찾아보세요</h2>
          <p>바다와 숲, 도시의 풍경에서 여행의 시작을 찾아보세요.</p>
        </div><Link className="section-more" to="/places">전체보기 <span aria-hidden="true">→</span></Link></div>
        {state === 'loading' && <ContentState kind="loading" variant="cards" title="여행지를 불러오는 중입니다." />}
        {state === 'error' && <ContentState kind="error" title="여행지 정보를 불러오지 못했습니다." onRetry={() => { setState('loading'); setRetry(retry + 1) }} />}
        {state === 'ready' && (places.length ? <div className="destination-grid">{places.map((place) => <PlaceCard key={place.content_id} place={place} />)}</div> : <ContentState kind="empty" title="표시할 여행지가 없습니다." />)}
      </section>

      <section className="feature-banners" aria-label="여행 준비 바로가기">
        <Link className="feature-banner feature-banner-trip" to="/trips/new"><span className="feature-banner-copy"><strong>나만의 여행 일정 만들기</strong><span>가고 싶은 장소를 담아<br />여행 일정을 계획해보세요.</span><span className="banner-arrow" aria-hidden="true">→</span></span></Link>
      </section>

      <section className="events-section" aria-labelledby="events-title">
        <div className="section-heading"><div><h2 id="events-title">축제 · 행사</h2><p>지역의 새로운 소식을 함께 찾아보세요.</p></div><Link className="section-more" to="/events">전체보기 <span aria-hidden="true">→</span></Link></div>
        <EventsPanel compact />
      </section>
    </div>
  </main>
}
