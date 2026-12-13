import { describe, expect, it } from 'vitest'
import { categoryLabel } from './categoryLabels'

describe('categoryLabel', () => {
  it('uses verified public API labels and does not expose unknown internal codes', () => {
    expect(categoryLabel('NA')).toBe('자연관광')
    expect(categoryLabel('VE')).toBe('문화관광')
    expect(categoryLabel('XX')).toBe('관광지')
    expect(categoryLabel('자연')).toBe('자연')
  })
})
