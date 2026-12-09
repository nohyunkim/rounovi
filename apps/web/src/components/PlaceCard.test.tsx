import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { PlaceCard } from './PlaceCard'
import type { Place } from '../lib/api'
import { AuthProvider } from '../auth/AuthContext'
import { FavoritesProvider } from '../auth/FavoritesContext'

const place: Place = { content_id: '123', name: '성산일출봉', category: 'NA', category_name: '자연관광',
  address: '제주', latitude: null, longitude: null, description: null, image: null,
  source: '한국관광공사', content_type_id: '12', usage: null, db_id: null }

describe('PlaceCard', () => {
  it('links a TourAPI content ID to detail and shows a missing-image state', () => {
    const html = renderToStaticMarkup(<MemoryRouter><AuthProvider><FavoritesProvider><PlaceCard place={place} /></FavoritesProvider></AuthProvider></MemoryRouter>)
    expect(html).toContain('href="/places/123"')
    expect(html).toContain('제공된 이미지가 없습니다')
    expect(html).toContain('성산일출봉')
  })
})
