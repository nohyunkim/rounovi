import { afterEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { TripSharingControls } from './TripSharingControls'
import type { Trip } from '../lib/trips'

const trip: Trip = {
  id: 'trip-1', title: '제주 여행', start_date: '2026-03-10', end_date: '2026-03-11',
  version: 1, shared: true, items: [],
}

afterEach(() => vi.unstubAllGlobals())

it('explains why an active link is unavailable on another browser', () => {
  vi.stubGlobal('localStorage', { getItem: () => null })
  const html = renderToStaticMarkup(<TripSharingControls trip={trip} accessToken="test" />)
  expect(html).toContain('이 브라우저에는 링크가 저장되어 있지 않습니다')
  expect(html).toContain('이전 링크가 즉시 무효화됩니다')
  expect(html).not.toContain('읽기 전용 링크')
})

it('shows a saved link and warns that another device may have regenerated it', () => {
  vi.stubGlobal('localStorage', { getItem: () => 'saved-token' })
  vi.stubGlobal('window', { location: { origin: 'https://example.test' } })
  const html = renderToStaticMarkup(<TripSharingControls trip={trip} accessToken="test" />)
  expect(html).toContain('https://example.test/share/saved-token')
  expect(html).toContain('다른 기기에서 링크를 재발급했다면')
})
