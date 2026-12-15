import { FormEvent, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PlaceCard } from '../components/PlaceCard'
import { ContentState } from '../components/ContentState'
import { listCategories, listPlaces, listRegions, requestFailureMessage, type PlacePage, type Region } from '../lib/api'

export function filtersFromUrl(search: string) {
  const params = new URLSearchParams(search)
  const page = Number(params.get('page') || '1')
  const rawSort = params.get('sort') || 'updated'
  return {
    keyword: params.get('q') || '',
    region: params.get('region') || '',
    category: params.get('category') || '',
    sort: rawSort === 'title' || rawSort === 'created' ? rawSort : 'updated',
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  }
}

export function PlacesPage() {
  const [params, setParams] = useSearchParams()
  const filters = filtersFromUrl(params.toString())
  const [draft, setDraft] = useState(filters.keyword)
  const [regions, setRegions] = useState<Region[]>([])
  const [categories, setCategories] = useState<{ code: string; name: string }[]>([])
  const [data, setData] = useState<PlacePage | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  const [loadError, setLoadError] = useState('')

  useEffect(() => { setDraft(filters.keyword) }, [filters.keyword])
  useEffect(() => {
    const controller = new AbortController()
    listRegions(controller.signal).then(setRegions).catch(() => {})
    listCategories(controller.signal).then(setCategories).catch(() => {})
    return () => controller.abort()
  }, [])
  useEffect(() => {
    if (draft === filters.keyword) return
    const timer = window.setTimeout(() => update('q', draft), 350)
    return () => window.clearTimeout(timer)
    // The URL is the search source of truth; updates are intentionally debounced.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, filters.keyword])
  useEffect(() => {
    const controller = new AbortController()
    setState('loading'); setLoadError('')
    listPlaces({ keyword: filters.keyword, region: filters.region, category: filters.category,
      sort: filters.sort as 'title' | 'updated' | 'created', page: filters.page }, controller.signal)
      .then((result) => { setData(result); setState('ready') })
      .catch((error) => { if (error.name !== 'AbortError') { setLoadError(requestFailureMessage(error, '검색 결과를 불러오지 못했습니다.')); setState('error') } })
    return () => controller.abort()
  }, [filters.keyword, filters.region, filters.category, filters.sort, filters.page, retry])

  function update(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    update('q', draft.trim())
  }
  const pages = data ? Math.ceil(data.total / data.page_size) : 0
  return <main className="catalog-page">
    <header className="catalog-heading"><h1>여행지 탐색</h1><p>지역과 테마를 골라 마음에 드는 장소를 찾아보세요.</p></header>
    <form className="catalog-search" role="search" onSubmit={submit}>
      <label className="sr-only" htmlFor="places-query">여행지 검색</label>
      <input id="places-query" type="search" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="어디로 떠나고 싶으신가요?" />
      <button type="submit">검색</button>
    </form>
    <div className="catalog-filters">
      <label>지역 <select aria-label="지역" value={filters.region} onChange={(event) => update('region', event.target.value)}><option value="">전체</option>{regions.map((region) => <option key={region.slug} value={region.slug}>{region.name}</option>)}</select></label>
      <label>테마 <select aria-label="테마" value={filters.category} onChange={(event) => update('category', event.target.value)}><option value="">전체</option>{categories.map((category) => <option key={category.code} value={category.code}>{category.name}</option>)}</select></label>
      <label>정렬 <select aria-label="정렬" value={filters.sort} onChange={(event) => update('sort', event.target.value)}><option value="updated">최근 수정순</option><option value="created">최근 등록순</option><option value="title">제목순</option></select></label>
    </div>
    {state === 'loading' && <ContentState kind="loading" variant="cards" title="여행지를 검색하는 중입니다." description="여행지 정보를 불러오고 있습니다. 잠시만 기다려 주세요." />}
    {state === 'error' && <ContentState kind="error" title="검색 결과를 불러오지 못했습니다." description={loadError} onRetry={() => { setState('loading'); setRetry(value => value + 1) }} />}
    {state === 'ready' && data && <>
      <p className="catalog-count">검색 결과 {data.total.toLocaleString('ko-KR')}건{pages > 0 ? ` · ${data.page} / ${pages}페이지` : ''}</p>
      {data.items.length ? <div className="destination-grid">{data.items.map((place) => <PlaceCard key={place.content_id} place={place} />)}</div> : <div className="catalog-empty"><ContentState kind="empty" title="검색 결과가 없습니다." description="다른 지역이나 검색어로 다시 찾아보세요." /><Link className="ui-button ui-button-secondary" to="/places">검색 조건 초기화</Link></div>}
      {pages > 1 && <nav className="catalog-pagination" aria-label="검색 결과 페이지"><button type="button" disabled={filters.page <= 1} onClick={() => update('page', String(filters.page - 1))}>이전</button><span>{filters.page} / {pages}</span><button type="button" disabled={filters.page >= pages} onClick={() => update('page', String(filters.page + 1))}>다음</button></nav>}
    </>}
  </main>
}
