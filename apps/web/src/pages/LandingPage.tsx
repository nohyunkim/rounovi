import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ContentState } from '../components/ContentState'
import { TourismPhoto } from '../components/TourismPhoto'
import { listPlaces, type Place } from '../lib/api'

export function LandingPage() {
  const [places, setPlaces] = useState<Place[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'ROUNOVI | 발견한 장소를 나만의 여행으로'
    return () => { document.title = previousTitle }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    listPlaces({ category: 'NA', page_size: 18, sort: 'updated' }, controller.signal)
      .then(data => {
        setPlaces(data.items.filter(place => place.image).slice(0, 3))
        setStatus('ready')
      })
      .catch(error => { if (error.name !== 'AbortError') setStatus('error') })
    return () => controller.abort()
  }, [retry])

  return <main className="landing-page">
    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="landing-hero-copy">
        <p className="landing-overline">ROUNOVI · 국내 여행의 시작</p>
        <h1 id="landing-title">발견한 장소를<br /><em>나만의 여행으로.</em></h1>
        <p className="landing-hero-lead">국내 여행지를 둘러보고, 마음에 드는 곳을 날짜별 일정에 담아보세요. 떠나기 전의 설렘부터 여행의 기록까지 한곳에서 이어집니다.</p>
        <div className="landing-hero-actions">
          <Link className="ui-button ui-button-primary" to="/explore">여행지 둘러보기</Link>
          <Link className="ui-text-link" to="/trips/new">일정 만들기 <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="landing-hero-note"><span>DISCOVER</span><span>PLAN</span><span>SHARE</span></div>
      </div>
      <figure className="landing-hero-image">
        <img src="/images/jeju-coast.jpg" alt="제주 성산일출봉과 바다가 펼쳐진 풍경" width="1600" height="1069" fetchPriority="high" decoding="async" />
        <figcaption><span>JEJU · 성산일출봉</span><small>Jake Mullins / Unsplash</small></figcaption>
      </figure>
    </section>

    <section className="landing-discover" aria-labelledby="landing-discover-title">
      <div className="landing-section-head">
        <div><p className="landing-overline">여행지 탐색</p><h2 id="landing-discover-title">다음 여행의 한 장면</h2><p>한국관광공사 관광정보에서 실제 국내 장소를 소개합니다.</p></div>
        <Link className="ui-text-link" to="/explore">더 많은 여행지 보기 <span aria-hidden="true">↗</span></Link>
      </div>
      {status === 'loading' && <ContentState kind="loading" variant="cards" title="여행지를 불러오는 중입니다." />}
      {status === 'error' && <ContentState kind="error" title="여행지 정보를 불러오지 못했습니다." description="잠시 후 다시 확인해 주세요. 다른 콘텐츠는 계속 둘러볼 수 있습니다." onRetry={() => { setStatus('loading'); setRetry(value => value + 1) }} />}
      {status === 'ready' && (places.length ? <div className="landing-place-grid">{places.map(place => <Link className="landing-place" key={place.content_id} to={`/places/${place.content_id}`}>
        <span className="landing-place-image"><TourismPhoto image={place.image} alt={place.name} /></span>
        <span className="landing-place-info"><small>{place.category_name || '관광 정보'}</small><strong>{place.name}</strong><span>{place.address || '주소 정보 없음'}</span><span className="landing-photo-credit">{place.image?.credit} · {place.image?.license_type}</span></span>
      </Link>)}</div> : <ContentState kind="empty" title="사진과 함께 소개할 장소가 아직 없습니다." description="여행지 탐색에서 다른 장소를 살펴보세요." />)}
    </section>

    <section className="landing-journey" aria-labelledby="landing-journey-title">
      <div className="landing-journey-inner">
        <div className="landing-journey-copy">
          <p className="landing-overline">여행 일정 만들기</p>
          <h2 id="landing-journey-title">가고 싶은 곳이 모이면,<br />여행의 하루가 됩니다.</h2>
          <p>날짜별로 장소를 담고 방문 순서를 정리하세요. 지도에서 위치를 확인하며 동선을 살펴볼 수 있습니다.</p>
          <div className="landing-journey-capabilities" aria-label="일정 관리 기능"><span>날짜별 장소</span><span>방문 순서</span><span>지도 확인</span></div>
          <Link className="ui-button ui-button-primary" to="/trips/new">내 일정 시작하기</Link>
          <p className="landing-journey-footnote">완성한 일정은 읽기 전용 링크로 공유하거나 PDF로 내려받을 수 있습니다.</p>
        </div>
        <figure className="landing-journey-image"><img src="/images/trip-camping.jpg" alt="해 질 무렵 바닷가에 놓인 캠핑 텐트" width="1400" height="933" loading="lazy" decoding="async" /><figcaption>Hasse Lossius / Unsplash</figcaption></figure>
      </div>
    </section>
  </main>
}
