import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ContentState } from '../components/ContentState'
import { TourismPhoto } from '../components/TourismPhoto'
import { listPlaces, type Place } from '../lib/api'

const themes = [
  { id: 'NA', label: '자연', description: '바다와 산, 자연 속에서 쉬어가는 여행' },
  { id: 'VE', label: '문화', description: '지역의 역사와 문화 공간을 만나는 여행' },
  { id: 'EX', label: '체험', description: '직접 참여하고 경험하는 여행' },
]

const checklist = [
  '방문 날짜의 운영 정보와 휴무 여부 확인하기',
  '장소 주소와 이동 방법 살펴보기',
  '예약이 필요한 장소인지 확인하기',
  '날씨에 맞는 옷과 준비물 챙기기',
]

export function GuidePlaceEntry({ place, index, themeLabel }: { place: Place; index: number; themeLabel: string }) {
  return <article className={`guide-place${place.image ? ' has-photo' : ' no-photo'}`}>
    <span className="guide-place-index">{String(index + 1).padStart(2, '0')}</span>
    {place.image ? <Link className="guide-place-photo" to={`/places/${place.content_id}`}><TourismPhoto image={place.image} alt={place.name} /></Link> : <span className="guide-place-photo-empty" aria-hidden="true">{place.category_name || themeLabel}</span>}
    <div className="guide-place-copy"><small>{place.category_name || themeLabel}{place.address ? ` · ${place.address.split(' ').slice(0, 2).join(' ')}` : ''}</small><h3><Link to={`/places/${place.content_id}`}>{place.name}</Link></h3><p>{place.description || place.address || '상세 페이지에서 장소 정보를 확인하세요.'}</p><Link className="guide-place-link" to={`/places/${place.content_id}`}>장소 정보 보기 <span aria-hidden="true">→</span></Link></div>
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
    <header className="guides-intro"><div><p className="guides-kicker">여행 가이드</p><h1>관심 있는 테마에서<br />다음 여행지를 찾아보세요</h1><p>자연, 문화, 체험으로 국내 관광지를 살펴보고 여행 준비에 필요한 내용을 확인하세요.</p></div><Link className="ui-text-link" to="/explore">관광지 탐색 <span aria-hidden="true">→</span></Link></header>

    <section className="guide-themes" aria-labelledby="guide-theme-heading">
      <div className="guides-section-heading"><h2 id="guide-theme-heading">테마별 관광지</h2><p>자연, 문화, 체험 중 관심 있는 여행지를 살펴보세요.</p></div>
      <div className="guide-theme-tabs" role="tablist" aria-label="여행 테마">
        {themes.map(item => <button key={item.id} id={`theme-${item.id}`} type="button" role="tab" aria-selected={theme === item.id} aria-controls="guide-place-panel" className={theme === item.id ? 'is-active' : ''} onClick={() => setTheme(item.id)}>{item.label}</button>)}
      </div>
      <div id="guide-place-panel" role="tabpanel" aria-labelledby={`theme-${theme}`}>
        <p className="guide-theme-description">{activeTheme.description}</p>
        {state === 'loading' && <ContentState kind="loading" variant="cards" title="여행지를 불러오는 중입니다." />}
        {state === 'error' && <ContentState kind="error" title="여행지 정보를 불러오지 못했습니다." description="잠시 후 다시 시도해 주세요." onRetry={() => setRetry(value => value + 1)} />}
        {state === 'ready' && (places.length ? <div className="guide-place-list">{places.slice(0, 6).map((place, index) => <GuidePlaceEntry key={place.content_id} place={place} index={index} themeLabel={activeTheme.label} />)}</div> : <ContentState kind="empty" title="이 테마의 여행지 정보가 없습니다." description="다른 테마를 선택하거나 전체 여행지를 둘러보세요." />)}
      </div>
      <Link className="ui-text-link guide-all-places" to={`/places?category=${theme}`}>{activeTheme.label} 여행지 더 보기 <span aria-hidden="true">→</span></Link>
    </section>

    <section className="guide-planning" aria-labelledby="guide-planning-title"><div className="guide-planning-inner"><div><p className="guides-kicker">여행 준비</p><h2 id="guide-planning-title">장소를 찾았다면 일정을 만들어보세요</h2><p>가고 싶은 장소를 날짜별로 정리하고 방문 순서를 조정할 수 있습니다.</p></div><Link className="ui-button ui-button-primary" to="/trips/new">여행 일정 만들기</Link></div></section>

    <section className="guide-checklist" aria-labelledby="guide-checklist-title"><div><h2 id="guide-checklist-title">떠나기 전 확인할 것</h2><p>운영 정보와 예약 조건은 장소마다 달라질 수 있습니다. 방문 전에 공식 정보를 확인하세요.</p><Link className="ui-text-link" to="/events">축제·행사 살펴보기 <span aria-hidden="true">→</span></Link></div><ul>{checklist.map(item => <li key={item}><span aria-hidden="true">✓</span>{item}</li>)}</ul></section>
  </main>
}
