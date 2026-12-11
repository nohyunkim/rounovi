import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { createTripPdf } from './tripPdf'
import type { PublicTrip } from './trips'

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })

describe('downloadable itinerary PDF', () => {
  it('embeds a Korean font, creates A4 pages, and splits a long itinerary', async () => {
    const font = await readFile(resolve('public/fonts/NotoSansKR-Regular.ttf'))
    globalThis.fetch = vi.fn(async () => new Response(font, { status: 200 })) as typeof fetch
    const trip: PublicTrip = {
      title: '제주 가족 여행', start_date: '2026-03-10', end_date: '2026-03-20',
      items: Array.from({ length: 70 }, (_, index) => ({
        id: `item-${index}`, visit_date: `2026-03-${String(10 + Math.floor(index / 7)).padStart(2, '0')}`,
        sort_order: index % 7, name: `성산일출봉과 아주 긴 한글 관광지 이름 ${index} `.repeat(3),
        address: '제주특별자치도 서귀포시 성산읍 일출로 284', latitude: null, longitude: null,
        category: '자연', description: null, image_url: null, image_credit: null,
      })),
    }
    const bytes = await createTripPdf(trip)
    expect(bytes.slice(0, 5)).toEqual(new Uint8Array([37, 80, 68, 70, 45]))
    const document = await PDFDocument.load(bytes)
    expect(document.getPageCount()).toBeGreaterThan(1)
    for (const page of document.getPages()) {
      expect(page.getWidth()).toBeCloseTo(595.28, 1)
      expect(page.getHeight()).toBeCloseTo(841.89, 1)
    }
  }, 30_000)

  it('creates a valid PDF for an empty itinerary', async () => {
    const font = await readFile(resolve('public/fonts/NotoSansKR-Regular.ttf'))
    globalThis.fetch = vi.fn(async () => new Response(font, { status: 200 })) as typeof fetch
    const bytes = await createTripPdf({ title: '빈 여행', start_date: '2026-03-10', end_date: '2026-03-10', items: [] })
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1)
  }, 30_000)
})
