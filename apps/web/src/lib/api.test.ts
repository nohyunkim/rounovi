import { describe, expect, it } from 'vitest'
import { buildApiUrl } from './api'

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
