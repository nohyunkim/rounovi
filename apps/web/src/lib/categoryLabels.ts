// Labels match the public /api/v1/categories response.
const labels: Record<string, string> = {
  AC: '숙박', EV: '축제·공연·행사', EX: '체험관광',
  FD: '음식', HS: '역사관광', LS: '레저스포츠',
  NA: '자연관광', SH: '쇼핑', VE: '문화관광',
}

export function categoryLabel(code: string | null | undefined, fallback = '관광지') {
  return code ? labels[code] ?? (/^[A-Z]{2,4}$/.test(code) ? fallback : code) : fallback
}
