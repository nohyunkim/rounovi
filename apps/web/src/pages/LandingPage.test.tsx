import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { LandingPage } from './LandingPage'

describe('LandingPage', () => {
  it('connects the search and credited regional photos to discovery', () => {
    const html = renderToStaticMarkup(<MemoryRouter><LandingPage /></MemoryRouter>)
    expect(html).toContain('aria-label="여행 준비 바로가기"')
    expect(html).toContain('id="landing-query"')
    for (const slug of ['jeju', 'busan', 'gangneung', 'gyeongju']) {
      expect(html).toContain(`href="/regions/${slug}"`)
    }
    expect(html).toContain('foto DIAL / Unsplash')
    expect(html).toContain('Neo Y / Unsplash')
  })
})
