import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { Place } from '../lib/api'
import { GuidePlaceEntry } from './GuidesPage'

const place: Place = {
  content_id: 'mock-place-1', name: '매우 길고 긴 한국어 관광지 이름 테스트', category: 'NA',
  category_name: '자연관광', address: '긴 광역 지역명 특별자치도 구 시 읍', latitude: null,
  longitude: null, description: '장소 설명', image: null, source: 'mock',
  content_type_id: '12', usage: null, db_id: null,
}

describe('GuidePlaceEntry', () => {
  it('uses the no-photo grid variant and retains title, region and detail links', () => {
    const html = renderToStaticMarkup(<MemoryRouter><GuidePlaceEntry place={place} index={0} themeLabel="자연" /></MemoryRouter>)
    expect(html).toContain('guide-place no-photo')
    expect(html).toContain('매우 길고 긴 한국어 관광지 이름 테스트')
    expect(html).toContain('긴 광역')
    expect(html.match(/href="\/places\/mock-place-1"/g)).toHaveLength(2)
    expect(html).not.toContain('guide-place-photo"')
  })

  it('uses the photo grid variant when an image exists', () => {
    const withImage = { ...place, image: { url: '/images/jeju-coast.jpg', credit: 'mock', license_type: 'mock' } }
    const html = renderToStaticMarkup(<MemoryRouter><GuidePlaceEntry place={withImage} index={1} themeLabel="자연" /></MemoryRouter>)
    expect(html).toContain('guide-place has-photo')
    expect(html).toContain('guide-place-photo')
  })
})
