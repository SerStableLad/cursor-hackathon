function pad2(value: number) {
  return String(value).padStart(2, '0')
}

/**
 * Returns the UTC date tag used by forecast APIs, e.g. 2024-04-09.
 */
export function getDateTag(date: Date = new Date()) {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`
}

/**
 * Returns the ISO week tag (UTC) used by forecast APIs, e.g. 2024-W11.
 */
export function getWeekTag(date: Date = new Date()) {
  const year = date.getUTCFullYear()
  const jan1 = Date.UTC(year, 0, 1)
  const dayMillis = 86400000
  const millisFromYearStart = date.getTime() - jan1
  const week = Math.ceil((millisFromYearStart / dayMillis + new Date(jan1).getUTCDay() + 1) / 7)
  return `${year}-W${pad2(week)}`
}
