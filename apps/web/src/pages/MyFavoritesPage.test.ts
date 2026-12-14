import { describe, expect, it } from 'vitest'
import { splitTripsByDate } from './MyFavoritesPage'
import type { Trip } from '../lib/trips'

const trip = (id: string, end_date: string): Trip => ({
  id, title: id, start_date: end_date, end_date, version: 1, shared: false, items: [],
})

describe('splitTripsByDate', () => {
  it('keeps trips ending today with upcoming travel', () => {
    const groups = splitTripsByDate([
      trip('past', '2026-12-13'), trip('today', '2026-12-14'), trip('future', '2026-12-20'),
    ], '2026-12-14')
    expect(groups.upcoming.map(item => item.id)).toEqual(['today', 'future'])
    expect(groups.past.map(item => item.id)).toEqual(['past'])
  })
})
