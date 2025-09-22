import type { Branch } from './branches'

// Approximate UTC dates for the 12 Jie (节) boundaries that define month changes in Zi Ping.
// These are average Gregorian dates; true times vary yearly by hours.
// Order starting at previous year's Daxue (Zi month) to current year's Daxue.

type Boundary = { date: Date; branch: Branch; monthNumber: number }

function dUTC(y: number, m: number, d: number) {
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0))
}

export function monthBoundariesUTC(year: number): Boundary[] {
  const prev = year - 1
  return [
    { date: dUTC(prev, 12, 7), branch: 'Zi', monthNumber: 11 },
    { date: dUTC(year, 1, 5), branch: 'Chou', monthNumber: 12 },
    { date: dUTC(year, 2, 4), branch: 'Yin', monthNumber: 1 },
    { date: dUTC(year, 3, 6), branch: 'Mao', monthNumber: 2 },
    { date: dUTC(year, 4, 5), branch: 'Chen', monthNumber: 3 },
    { date: dUTC(year, 5, 6), branch: 'Si', monthNumber: 4 },
    { date: dUTC(year, 6, 6), branch: 'Wu', monthNumber: 5 },
    { date: dUTC(year, 7, 7), branch: 'Wei', monthNumber: 6 },
    { date: dUTC(year, 8, 7), branch: 'Shen', monthNumber: 7 },
    { date: dUTC(year, 9, 7), branch: 'You', monthNumber: 8 },
    { date: dUTC(year, 10, 8), branch: 'Xu', monthNumber: 9 },
    { date: dUTC(year, 11, 7), branch: 'Hai', monthNumber: 10 },
    { date: dUTC(year, 12, 7), branch: 'Zi', monthNumber: 11 },
  ]
}

export function getMonthInfoUTC(dateUTC: Date) {
  const year = dateUTC.getUTCFullYear()
  const boundaries = monthBoundariesUTC(year)
  let current = boundaries[0]
  for (const b of boundaries) {
    if (dateUTC >= b.date) current = b
  }
  return current // has branch and monthNumber (1..12 with 11,12 used for Zi/Chou)
}

export function getLichunUTC(year: number) {
  return monthBoundariesUTC(year).find((b) => b.branch === 'Yin')!.date
}

