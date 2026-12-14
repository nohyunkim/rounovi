import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { SiteHeader, isNavigationActive } from './SiteHeader'

describe('SiteHeader', () => {
  it('marks exploration, itinerary and guide routes in the correct navigation group', () => {
    expect(isNavigationActive('/explore', '/places/123')).toBe(true)
    expect(isNavigationActive('/explore', '/regions/jeju')).toBe(true)
    expect(isNavigationActive('/explore', '/events')).toBe(true)
    expect(isNavigationActive('/my-trips', '/trips/trip-id')).toBe(true)
    expect(isNavigationActive('/my-trips', '/trips/new')).toBe(false)
    expect(isNavigationActive('/my-trips', '/share/public-token')).toBe(false)
    expect(isNavigationActive('/trips/new', '/trips/new')).toBe(true)
    expect(isNavigationActive('/guides', '/guides')).toBe(true)
  })
  it('renders the accessible menu control and all primary navigation destinations', () => {
    const html = renderToStaticMarkup(<MemoryRouter><AuthProvider><SiteHeader /></AuthProvider></MemoryRouter>)
    expect(html).toContain('aria-label="메뉴 열기"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('aria-controls="site-navigation"')
    expect(html).toContain('id="site-navigation"')
    expect(html).toContain('href="/explore"')
    expect(html).toContain('href="/trips/new"')
    expect(html).toContain('href="/my-trips"')
    expect(html).toContain('href="/guides"')
  })
})
