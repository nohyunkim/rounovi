import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiHealthCheck } from '../components/ApiHealthCheck'

const regions = [
  { name: '제주도', slug: 'jeju', description: '섬과 해안', image: '/images/jeju-coast.jpg', alt: '제주 성산일출봉과 해안' },
  { name: '부산', slug: 'busan', description: '도시와 바다', image: '/images/busan-city-sea.jpg', alt: '부산의 다리와 바다, 도시 풍경' },
  { name: '강릉', slug: 'gangneung', description: '동해안', image: '/images/gangneung-pines.jpg', alt: '강릉의 소나무와 해변' },
  { name: '경주', slug: 'gyeongju', description: '역사와 문화', image: '/images/gyeongju-architecture.jpg', alt: '경주 사찰의 전통 건축물' },
] as const

export function getSearchDestination(query: string) {
  const trimmed = query.trim()
  return trimmed ? `/places?q=${encodeURIComponent(trimmed)}` : '/places'
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="10.8" cy="10.8" r="6.6" />
      <path d="m16 16 5 5" />
    </svg>
  )
}

function TravelSearch() {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    navigate(getSearchDestination(query))
  }

  return (
    <form className="travel-search" role="search" onSubmit={handleSubmit}>
      <label className="sr-only" htmlFor="travel-query">여행지, 지역, 관광지 검색</label>
      <span className="travel-search-icon"><SearchIcon /></span>
      <input
        id="travel-query"
        name="q"
        type="search"
        autoComplete="off"
        placeholder="여행지, 지역, 관광지를 검색해보세요"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <button type="submit">검색</button>
    </form>
  )
}

export function ExplorePage() {
  return (
    <main className="explore-page">
      <section className="explore-hero" aria-labelledby="explore-title">
        <div className="explore-hero-content">
          <h1 id="explore-title">다음 여행은<br />어디로 떠나볼까요?</h1>
          <p>여행지 탐색부터 일정 계획까지,<br />rounovi와 함께 더 편리하게 여행을 준비하세요.</p>
          <TravelSearch />
          <div className="popular-regions" aria-label="인기 지역 바로가기">
            <span>지역 바로가기</span>
            {regions.map((region) => (
              <Link key={region.slug} to={`/regions/${region.slug}`}>{region.name}</Link>
            ))}
          </div>
        </div>
      </section>

      <div className="explore-content">
        <section className="destination-section" aria-labelledby="destinations-title">
          <div className="section-heading">
            <div>
              <h2 id="destinations-title">지금, 이런 여행지는 어때요?</h2>
              <p>여행지 사진 예시 · 실제 추천 데이터는 준비 중입니다.</p>
            </div>
            <Link className="section-more" to="/places">전체보기 <span aria-hidden="true">→</span></Link>
          </div>
          <div className="destination-grid">
            {regions.map((region) => (
              <Link className="destination-card" key={region.slug} to={`/regions/${region.slug}`}>
                <div className="destination-image-wrap">
                  <img src={region.image} alt={region.alt} loading="lazy" />
                </div>
                <h3>{region.name}</h3>
                <p>{region.description}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="feature-banners" aria-label="여행 준비 바로가기">
          <Link className="feature-banner feature-banner-trip" to="/trips/new">
            <span className="feature-banner-copy">
              <strong>나만의 여행 일정 만들기</strong>
              <span>가고 싶은 장소를 담아<br />여행 일정을 계획해보세요.</span>
              <span className="banner-arrow" aria-hidden="true">→</span>
            </span>
          </Link>
          <Link className="feature-banner feature-banner-guide" to="/guides">
            <span className="feature-banner-copy">
              <strong>여행 가이드</strong>
              <span>계절별 추천 여행지와 여행 팁,<br />준비물까지 한곳에.</span>
              <span className="banner-arrow" aria-hidden="true">→</span>
            </span>
            <span className="guide-paper" aria-hidden="true"><span /><span /><span /></span>
          </Link>
        </section>

        <section className="events-section" aria-labelledby="events-title">
          <div className="section-heading">
            <div>
              <h2 id="events-title">축제 · 행사</h2>
              <p>지역의 새로운 소식도 함께 찾아보세요.</p>
            </div>
            <Link className="section-more" to="/events">전체보기 <span aria-hidden="true">→</span></Link>
          </div>
          <div className="events-empty">
            <span className="events-empty-mark" aria-hidden="true">✦</span>
            <div>
              <strong>행사 정보를 준비하고 있어요</strong>
              <p>공식 데이터가 연결되면 일정과 장소를 확인할 수 있습니다.</p>
            </div>
            <Link to="/events">준비 상태 보기 <span aria-hidden="true">→</span></Link>
          </div>
        </section>

        {import.meta.env.DEV && (
          <details className="developer-check">
            <summary>개발용 · API 연결 확인</summary>
            <ApiHealthCheck />
          </details>
        )}
      </div>
    </main>
  )
}
