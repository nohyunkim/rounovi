export function dateLabel(value: string) {
  const date = new Date(`${value}T12:00:00Z`)
  return new Intl.DateTimeFormat('ko-KR', { month: '2-digit', day: '2-digit', weekday: 'short', timeZone: 'UTC' }).format(date)
}

export function dateRangeLabel(start: string, end: string) {
  return `${start.replaceAll('-', '. ')}. – ${end.replaceAll('-', '. ')}.`
}
