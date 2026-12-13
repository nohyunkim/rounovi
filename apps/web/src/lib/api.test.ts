import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, buildApiUrl, buildPlacesPath, fetchWithTimeout, listPlaces, requestFailureMessage } from './api'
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

describe('request failures', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('distinguishes auth, quota, upstream, timeout, and network errors', () => {
    expect(requestFailureMessage(new ApiError(401, 'trip'), 'fallback')).toContain('세션')
    expect(requestFailureMessage(new ApiError(429, 'quota'), 'fallback')).toContain('요청 한도')
    expect(requestFailureMessage(new ApiError(503, 'upstream'), 'fallback')).toContain('일시적')
    expect(requestFailureMessage(new DOMException('late', 'TimeoutError'), 'fallback')).toContain('초과')
    expect(requestFailureMessage(new TypeError('offline'), 'fallback')).toContain('네트워크')
  })

  it('aborts a stalled read rather than leaving a loading state forever', async () => {
    vi.stubGlobal('fetch', (_url: string, options: RequestInit) => new Promise((_resolve, reject) => {
      options.signal?.addEventListener('abort', () => reject(options.signal?.reason))
    }))
    await expect(fetchWithTimeout('/test', {}, 10)).rejects.toMatchObject({ name: 'TimeoutError' })
  })
})
