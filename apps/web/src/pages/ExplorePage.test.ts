import { describe, expect, it } from 'vitest'
import { getSearchDestination } from './ExplorePage'

describe('explore search routing', () => {
  it('keeps a Korean search term in the places URL', () => {
    expect(getSearchDestination('  제주 바다  ')).toBe('/places?q=%EC%A0%9C%EC%A3%BC%20%EB%B0%94%EB%8B%A4')
  })

  it('opens the places route for an empty search', () => {
    expect(getSearchDestination('   ')).toBe('/places')
  })
})
