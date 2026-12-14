import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ContentState } from './ContentState'

describe('ContentState', () => {
  it('renders four card placeholders for the desktop listing grid', () => {
    const html = renderToStaticMarkup(<ContentState kind="loading" variant="cards" title="여행지 검색 중" />)
    expect(html.match(/class="content-skeleton-card"/g)).toHaveLength(4)
    expect(html).toContain('aria-label="여행지 검색 중"')
  })
})
