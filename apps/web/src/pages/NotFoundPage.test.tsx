import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { NotFoundPage } from './NotFoundPage'

describe('NotFoundPage', () => {
  it('offers working home and exploration routes without development copy', () => {
    const html = renderToStaticMarkup(<MemoryRouter><NotFoundPage /></MemoryRouter>)
    expect(html).toContain('<h1>페이지를 찾을 수 없습니다</h1>')
    expect(html).toContain('href="/explore"')
    expect(html).toContain('href="/"')
    expect(html).not.toContain('예정된 작업')
  })
})
