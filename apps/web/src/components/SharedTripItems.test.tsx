import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { PublicTripItem } from '../lib/trips'
import { SharedTripItems } from './SharedTripItems'

const items: PublicTripItem[] = [
  { id: 'one', visit_date: '2026-09-01', sort_order: 1, name: '첫 번째 긴 한국어 장소명입니다', address: '제주시 아주 긴 주소', latitude: 33.5, longitude: 126.5, category: '자연', description: '첫 장소 설명', image_url: '/mock-first.jpg', image_credit: 'mock' },
  { id: 'two', visit_date: '2026-09-01', sort_order: 2, name: '사진 없는 두 번째 장소', address: '서귀포시 주소', latitude: 33.2, longitude: 126.4, category: '문화', description: null, image_url: null, image_credit: null },
  { id: 'three', visit_date: '2026-09-01', sort_order: 3, name: '세 번째 장소', address: '제주도 주소', latitude: 33.3, longitude: 126.6, category: '체험', description: '세 번째 설명', image_url: '/mock-third.jpg', image_credit: null },
]

describe('SharedTripItems', () => {
  it('renders names and addresses in order with an image only when available', () => {
    const html = renderToStaticMarkup(<SharedTripItems items={items} selectedId={null} onSelect={() => {}} />)
    expect(html.indexOf('첫 번째 긴 한국어 장소명입니다')).toBeLessThan(html.indexOf('사진 없는 두 번째 장소'))
    expect(html.indexOf('사진 없는 두 번째 장소')).toBeLessThan(html.indexOf('세 번째 장소'))
    expect(html).toContain('제주시 아주 긴 주소')
    expect(html).toContain('서귀포시 주소')
    expect(html.match(/class="shared-place-image"/g)).toHaveLength(2)
  })

  it('exposes selected state on the matching keyboard-operable location button', () => {
    const html = renderToStaticMarkup(<SharedTripItems items={items} selectedId="two" onSelect={() => {}} />)
    expect(html).toContain('class="selected shared-trip-item"')
    expect(html).toContain('<button class="trip-item-main"><b>2</b>')
  })
})
