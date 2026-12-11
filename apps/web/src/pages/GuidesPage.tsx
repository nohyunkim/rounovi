import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ContentState } from '../components/ContentState'
import { TourismPhoto } from '../components/TourismPhoto'
import { listPlaces, type Place } from '../lib/api'

const themes = [
  { id: 'NA', label: '자연', description: '바다와 숲, 자연에서 쉬어가는 여행' },
  { id: 'VE', label: '문화', description: '지역의 문화와 관광 명소를 만나는 여행' },
  { id: 'EX', label: '체험', description: '직접 참여하고 경험하는 여행' },
]

const planningSteps = [
  ['01', '가고 싶은 곳을 모으기', '여행지 검색에서 관심 장소를 찾고 상세 정보와 위치를 살펴보세요.'],
  ['02', '날짜와 방문 순서 정하기', '일정에 장소를 담고 날짜별로 나누어 이동 흐름을 정리하세요.'],
  ['03', '일정을 저장하고 챙기기', '저장한 일정은 공유 링크로 함께 보거나 PDF로 내려받을 수 있습니다.'],
]

const checklist = [
  '여행 날짜와 운영 일정 다시 확인하기',
  '장소 주소와 이동 방법 살펴보기',
  '예약 내역과 신분증 챙기기',
  '날씨에 맞는 옷과 상비약 준비하기',
]

export function GuidePlaceEntry({ place, index, themeLabel }: { place: Place; index: number; themeLabel: string }) {
  return <article className={`guide-place${place.image ? ' has-photo' : ' no-photo'}`}>
    <span className="guide-place-index">{String(index + 1).padStart(2, '0')}</span>
    {place.image ? <Link className="guide-place-photo" to={`/places/${place.content_id}`}><TourismPhoto image={place.image} alt={place.name} /></Link> : <span className="guide-place-photo-empty" aria-hidden="true">{place.category_name || themeLabel}</span>}
    <div className="guide-place-copy"><small>{place.category_name || themeLabel}{place.address ? ` · ${place.address.split(' ').slice(0, 2).join(' ')}` : ''}</small><h3><Link to={`/places/${place.content_id}`}>{place.name}</Link></h3><p>{place.description || place.address || '장소 상세에서 위치와 이용 정보를 확인하세요.'}</p><Link className="guide-place-link" to={`/places/${place.content_id}`}>장소 정보 보기 <span aria-hidden="true">↗</span></Link></div>
  </article>
}

export function GuidesPage() {
  const [theme, setTheme] = useState('NA')
  const [places, setPlaces] = useState<Place[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const previousTitle = document.title
    document.title = '여행 가이드 | ROUNOVI'
    return () => { document.title = previousTitle }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setState('loading')
    listPlaces({ category: theme, page_size: 12, sort: 'updated' }, controller.signal)
      .then(result => { setPlaces(result.items); setState('ready') })
      .catch(error => { if (error.name !== 'AbortError') setState('error') })
    return () => controller.abort()
  }, [theme, retry])

  const activeTheme = themes.find(item => item.id === theme) ?? themes[0]

  return <main className="guides-page">
    <header className="guides-hero">
      <div className="guides-hero-copy">
        <p className="guides-kicker">ROUNOVI FIELD NOTES</p>
        <h1>여행을 준비하는<br /><em>작은 안내서</em></h1>
        <p>마음에 드는 장소를 발견하고, 날짜별 일정으로 이어가는 국내 여행 가이드입니다.</p>
        <Link className="ui-text-link" to="/explore">여행지 둘러보기 <span aria-hidden="true">↗</span></Link>
      </div>
      <figure><img src="/images/gangneung-beach.jpg" alt="강릉의 바다와 해변 풍경" width="1400" height="933" fetchPriority="high" /><figcaption>강릉의 해변 · 이미지 출처는 사진 출처 안내 참조</figcaption></figure>
    </header>

    <section className="guide-season-note" aria-labelledby="guide-season-title">
      <p className="guides-kicker">SEASONAL PLANNING</p>
      <h2 id="guide-season-title">계절을 먼저 정하고,<br />지금의 여행지를 찾아보세요.</h2>
      <p>계절별 운영 정보와 행사 일정은 장소마다 달라질 수 있습니다. 방문 날짜를 정한 뒤 공식 관광정보에서 최신 내용을 확인하고, 현재 계절에 어울리는 장소를 골라보세요.</p>
      <Link to="/events" className="ui-text-link">진행 중인 축제·행사 보기 <span aria-hidden="true">↗</span></Link>
    </section>

    <section className="guide-themes" aria-labelledby="guide-theme-heading">
      <div className="guides-section-heading"><p className="guides-kicker">PLACES BY THEME</p><h2 id="guide-theme-heading">어떤 풍경을 만나고 싶나요?</h2><p>한국관광공사 TourAPI의 실제 장소 정보입니다.</p></div>
      <div className="guide-theme-tabs" role="tablist" aria-label="여행 테마">
        {themes.map(item => <button key={item.id} id={`theme-${item.id}`} type="button" role="tab" aria-selected={theme === item.id} aria-controls="guide-place-panel" className={theme === item.id ? 'is-active' : ''} onClick={() => setTheme(item.id)}>{item.label}</button>)}
      </div>
      <div id="guide-place-panel" role="tabpanel" aria-labelledby={`theme-${theme}`}>
        <p className="guide-theme-description">{activeTheme.description}</p>
        {state === 'loading' && <ContentState kind="loading" variant="cards" title="여행지를 불러오는 중입니다." />}
        {state === 'error' && <ContentState kind="error" title="여행지 정보를 불러오지 못했습니다." description="잠시 후 다시 시도해 주세요." onRetry={() => setRetry(value => value + 1)} />}
        {state === 'ready' && (places.length ? <div className="guide-place-list">{places.slice(0, 6).map((place, index) => <GuidePlaceEntry key={place.content_id} place={place} index={index} themeLabel={activeTheme.label} />)}</div> : <ContentState kind="empty" title="이 테마의 여행지 정보가 없습니다." description="다른 테마를 선택하거나 전체 여행지를 살펴보세요." />)}
      </div>
      <Link className="ui-text-link guide-all-places" to={`/places?category=${theme}`}>이 테마의 여행지 더 보기 <span aria-hidden="true">↗</span></Link>
    </section>

    <section className="guide-planning" aria-labelledby="guide-planning-title">
      <div className="guides-section-heading"><p className="guides-kicker">PLAN AT YOUR PACE</p><h2 id="guide-planning-title">여행 일정, 차근차근</h2><p>ROUNOVI에서 제공하는 일정 관리 흐름을 따라 준비해 보세요.</p></div>
      <ol className="guide-steps">{planningSteps.map(([number, title, description]) => <li key={number}><span>{number}</span><h3>{title}</h3><p>{description}</p></li>)}</ol>
      <Link className="ui-button ui-button-primary" to="/trips/new">여행 일정 만들기</Link>
    </section>

    <section className="guide-checklist" aria-labelledby="guide-checklist-title">
      <div><p className="guides-kicker">BEFORE YOU GO</p><h2 id="guide-checklist-title">떠나기 전, 한 번 더</h2><p>장소별 운영 정보와 예약 조건은 달라질 수 있으니 방문 전에 확인해 주세요.</p></div>
      <ul>{checklist.map(item => <li key={item}><span aria-hidden="true">□</span>{item}</li>)}</ul>
    </section>
  </main>
}
