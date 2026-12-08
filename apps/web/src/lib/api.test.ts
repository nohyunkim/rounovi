import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildApiUrl, buildPlacesPath, listPlaces } from './api'
import { filtersFromUrl } from '../pages/PlacesPage'

describe('buildApiUrl', () => {
  it('joins the configured API origin with the endpoint', () => {
    expect(buildApiUrl('/api/v1/health', 'http://localhost:8000')).toBe(
      'http://localhost:8000/api/v1/health',
    )
  })

  it('removes a trailing slash from the API origin', () => {
    expect(buildApiUrl('/api/v1/health', 'http://localhost:8000/')).toBe(
      'http://localhost:8000/api/v1/health',
    )
  })
})

describe('tourism search', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('keeps keyword, region, category and pagination in the API URL', () => {
    expect(buildPlacesPath({ keyword: '제주 바다', region: 'jeju', category: 'NA', page: 2 }))
      .toBe('/api/v1/places?keyword=%EC%A0%9C%EC%A3%BC+%EB%B0%94%EB%8B%A4&region=jeju&category=NA&page=2')
    expect(filtersFromUrl('?q=부산&region=busan&page=3')).toMatchObject({ keyword: '부산', region: 'busan', page: 3 })
  })

  it('returns the actual response without inventing a result count', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [], total: 0, page: 1, page_size: 12 }) })
    vi.stubGlobal('fetch', fetchMock)
    const result = await listPlaces({ region: 'jeju' })
    expect(result.total).toBe(0)
    expect(fetchMock.mock.calls[0][0]).toContain('region=jeju')
  })
})
