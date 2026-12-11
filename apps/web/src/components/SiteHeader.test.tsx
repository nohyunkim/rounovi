import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { SiteHeader } from './SiteHeader'

describe('SiteHeader', () => {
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
