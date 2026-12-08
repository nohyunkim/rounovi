import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiHealthCheck } from '../components/ApiHealthCheck'
import { EventsPanel } from '../components/EventsPanel'
import { PlaceCard } from '../components/PlaceCard'
import { listPlaces, type Place } from '../lib/api'

const regions = [
  { name: '제주도', slug: 'jeju' },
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
    listPlaces({ page_size: 4, sort: 'updated' }, controller.signal)
      .then((data) => { setPlaces(data.items); setState('ready') })
      .catch((error) => { if (error.name !== 'AbortError') setState('error') })
    return () => controller.abort()
  }, [retry])

  return <main className="explore-page">
    <section className="explore-hero" aria-labelledby="explore-title">
      <div className="explore-hero-content">
        <h1 id="explore-title">다음 여행은<br />어디로 떠나볼까요?</h1>
        <p>여행지 탐색부터 일정 계획까지,<br />rounovi와 함께 더 편리하게 여행을 준비하세요.</p>
        <TravelSearch />
        <div className="popular-regions" aria-label="지역 바로가기">
          <span>지역 바로가기</span>
          {regions.map((region) => <Link key={region.slug} to={`/regions/${region.slug}`}>{region.name}</Link>)}
        </div>
      </div>
    </section>

    <div className="explore-content">
      <section className="destination-section" aria-labelledby="destinations-title">
        <div className="section-heading"><div>
          <h2 id="destinations-title">지금, 이런 여행지는 어때요?</h2>
          <p>한국관광공사 관광정보 · 최근 수정된 여행지</p>
        </div><Link className="section-more" to="/places">전체보기 <span aria-hidden="true">→</span></Link></div>
        {state === 'loading' && <p className="data-message" role="status">여행지를 불러오는 중입니다.</p>}
        {state === 'error' && <div className="data-message" role="alert">여행지 정보를 불러오지 못했습니다. <button type="button" onClick={() => { setState('loading'); setRetry(retry + 1) }}>다시 시도</button></div>}
        {state === 'ready' && (places.length ? <div className="destination-grid">{places.map((place) => <PlaceCard key={place.content_id} place={place} />)}</div> : <p className="data-message">표시할 여행지가 없습니다.</p>)}
      </section>

      <section className="feature-banners" aria-label="여행 준비 바로가기">
        <Link className="feature-banner feature-banner-trip" to="/trips/new"><span className="feature-banner-copy"><strong>나만의 여행 일정 만들기</strong><span>가고 싶은 장소를 담아<br />여행 일정을 계획해보세요.</span><span className="banner-arrow" aria-hidden="true">→</span></span></Link>
        <Link className="feature-banner feature-banner-guide" to="/guides"><span className="feature-banner-copy"><strong>여행 가이드</strong><span>계절별 추천 여행지, 여행 팁,<br />준비물까지 한곳에.</span><span className="banner-arrow" aria-hidden="true">→</span></span><span className="guide-paper" aria-hidden="true"><span /><span /><span /></span></Link>
      </section>

      <section className="events-section" aria-labelledby="events-title">
        <div className="section-heading"><div><h2 id="events-title">축제 · 행사</h2><p>지역의 새로운 소식을 함께 찾아보세요.</p></div><Link className="section-more" to="/events">전체보기 <span aria-hidden="true">→</span></Link></div>
        <EventsPanel compact />
      </section>
      {import.meta.env.DEV && <details className="developer-check"><summary>개발용 · API 연결 확인</summary><ApiHealthCheck /></details>}
    </div>
  </main>
}
