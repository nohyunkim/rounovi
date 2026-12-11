import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { PlaceCard } from './PlaceCard'
import type { Place } from '../lib/api'
import { AuthProvider } from '../auth/AuthContext'
import { FavoritesProvider } from '../auth/FavoritesContext'

const place: Place = {
  content_id: '123', name: '성산일출봉', category: 'NA', category_name: '자연관광',
  address: '제주', latitude: null, longitude: null, description: null, image: null,
  source: '한국관광공사', content_type_id: '12', usage: null, db_id: null,
}

describe('PlaceCard', () => {
  it('links a TourAPI content ID and keeps a place without an image readable', () => {
    const html = renderToStaticMarkup(<MemoryRouter><AuthProvider><FavoritesProvider><PlaceCard place={place} /></FavoritesProvider></AuthProvider></MemoryRouter>)
    expect(html).toContain('href="/places/123"')
    expect(html).toContain('is-text-only')
    expect(html).toContain('성산일출봉')
    expect(html).toContain('자연관광')
    expect(html).toContain('aria-label="성산일출봉 즐겨찾기 저장"')
    expect(html.indexOf('</a><button')).toBeGreaterThan(-1)
  })

  it('keeps a long Korean title in a distinct, full-width text area', () => {
    const longPlace = { ...place, name: '긴한국어여행지이름테스트예시입니다아주길게' }
    const html = renderToStaticMarkup(<MemoryRouter><AuthProvider><FavoritesProvider><PlaceCard place={longPlace} /></FavoritesProvider></AuthProvider></MemoryRouter>)
    expect(html).toContain('<div class="destination-no-photo"><small>자연관광</small><h3>긴한국어여행지이름테스트예시입니다아주길게</h3>')
    expect(html).toContain('card-favorite-button')
  })
})
