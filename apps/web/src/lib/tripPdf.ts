import { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { categoryLabel } from './categoryLabels'
import type { PublicTrip } from './trips'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 48
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const BLUE = rgb(0.027, 0.388, 0.784)
const INK = rgb(0.09, 0.14, 0.2)
const MUTED = rgb(0.37, 0.43, 0.49)

function wrap(text: string, size: number, width: number, measure: (value: string, size: number) => number): string[] {
  const lines: string[] = []
  let line = ''
  for (const character of text) {
    if (character === '\n') { lines.push(line); line = ''; continue }
    if (measure(line + character, size) > width && line) {
      lines.push(line.trimEnd()); line = character.trimStart()
    } else line += character
  }
  if (line || !lines.length) lines.push(line)
  return lines
}

export async function createTripPdf(trip: PublicTrip): Promise<Uint8Array> {
  const response = await fetch('/fonts/NotoSansKR-Regular.ttf')
  if (!response.ok) throw new Error('PDF 글꼴을 불러오지 못했습니다.')
  const document = await PDFDocument.create()
  document.registerFontkit(fontkit)
  const font = await document.embedFont(await response.arrayBuffer(), { subset: false })
  const latin = await document.embedFont(StandardFonts.Helvetica)
  document.setTitle(`${trip.title} 일정표`)
  document.setCreator('ROUNOVI')
  let page: PDFPage = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  let y = PAGE_HEIGHT - 72
  let pageNumber = 0
  function runsOf(text: string) {
    const runs: { text: string; ascii: boolean }[] = []
    for (const character of text) {
      const ascii = (character.codePointAt(0) ?? 0) < 128
      const previous = runs.at(-1)
      if (previous?.ascii === ascii) previous.text += character
      else runs.push({ text: character, ascii })
    }
    return runs
  }
  function measure(text: string, size: number) {
    return runsOf(text).reduce((total, run) => total + (run.ascii ? latin : font).widthOfTextAtSize(run.text, size), 0)
  }
  function draw(text: string, x: number, baseline: number, size: number, color = INK) {
    let position = x
    for (const run of runsOf(text)) {
      const face = run.ascii ? latin : font
      page.drawText(run.text, { x: position, y: baseline, size, font: face, color })
      position += face.widthOfTextAtSize(run.text, size)
    }
  }
  function nextPage() {
    page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]); pageNumber += 1
    draw('ROUNOVI', MARGIN, PAGE_HEIGHT - 35, 10, BLUE)
    draw(String(pageNumber), PAGE_WIDTH - MARGIN - 15, 28, 9, MUTED)
    y = PAGE_HEIGHT - 72
  }
  function ensure(height: number) { if (y - height < 54) nextPage() }
  function lines(text: string, size: number, lineHeight: number, color = INK, indent = 0) {
    for (const line of wrap(text, size, CONTENT_WIDTH - indent, measure)) {
      ensure(lineHeight)
      if (line) draw(line, MARGIN + indent, y, size, color)
      y -= lineHeight
    }
  }
  draw('ROUNOVI', MARGIN, PAGE_HEIGHT - 35, 10, BLUE)
  pageNumber = 1
  draw('1', PAGE_WIDTH - MARGIN - 15, 28, 9, MUTED)
  lines(trip.title, 22, 31)
  y -= 4
  lines(`${trip.start_date}  ~  ${trip.end_date}`, 11, 19, MUTED)
  y -= 20
  const start = new Date(`${trip.start_date}T12:00:00Z`)
  const end = new Date(`${trip.end_date}T12:00:00Z`)
  const days = Math.min(62, Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1))
  for (let index = 0; index < days; index++) {
    const date = new Date(start.getTime() + index * 86400000).toISOString().slice(0, 10)
    const items = trip.items.filter(item => item.visit_date === date).sort((a, b) => a.sort_order - b.sort_order)
    ensure(80)
    page.drawRectangle({ x: MARGIN, y: y - 27, width: CONTENT_WIDTH, height: 35, color: rgb(0.93, 0.96, 0.99) })
    draw(`Day ${index + 1}   ${date}`, MARGIN + 12, y - 16, 12, BLUE)
    y -= 46
    if (!items.length) { lines('등록된 장소가 없습니다.', 10, 18, MUTED, 12); y -= 13; continue }
    for (const [order, item] of items.entries()) {
      const nameLines = wrap(`${order + 1}. ${item.name}`, 12, CONTENT_WIDTH - 18, measure)
      ensure(nameLines.length * 19 + 36)
      for (const line of nameLines) { draw(line, MARGIN + 9, y, 12); y -= 19 }
      if (item.address) lines(item.address, 9.5, 15, MUTED, 18)
      if (item.category) lines(categoryLabel(item.category), 9.5, 15, MUTED, 18)
      y -= 13
    }
    y -= 9
  }
  return document.save()
}

export function downloadTripPdf(bytes: Uint8Array, title: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `ROUNOVI_${title.replace(/[\\/:*?"<>|]/g, '').replaceAll('\n', ' ').replaceAll('\r', ' ').trim().slice(0, 80) || '여행'}_일정표.pdf`
  document.body.append(anchor); anchor.click(); anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
