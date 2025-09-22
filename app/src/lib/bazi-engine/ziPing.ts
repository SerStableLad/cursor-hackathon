import { BRANCHES, BRANCH_TO_ELEMENT, type Branch } from './data/branches'
import { BRANCH_HIDDEN_STEMS } from './data/branchHiddenStems'
import { STEMS, STEM_TO_ELEMENT, type Stem } from './data/stems'
import { getLichunUTC, getMonthInfoUTC } from './data/solarTermsApprox'
import type { Pillar } from '../zod-schemas/derived'

export type ZiPingInput = {
  iso: string // ISO-8601 timestamp or date
  timezone: string // IANA (not used for hour; hour uses UTC per requirement)
  hasTime?: boolean
}

export type ZiPingOutput = {
  pillars: { year: Pillar; month: Pillar; day: Pillar; hour?: Pillar }
  dayMaster: Stem
  accuracy: 'full' | 'partial'
}

function pillar(stem: Stem, branch: Branch): Pillar {
  return {
    stem,
    branch,
    hiddenStems: BRANCH_HIDDEN_STEMS[branch],
  }
}

function getYearPillar(dtUTC: Date): Pillar {
  const y = dtUTC.getUTCFullYear()
  const lichun = getLichunUTC(y)
  // Solar year shifts at Lichun; if before Lichun, use previous year
  const solarYear = dtUTC < lichun ? y - 1 : y
  const stem = STEMS[((solarYear - 4) % 10 + 10) % 10]
  const branch = BRANCHES[((solarYear - 4) % 12 + 12) % 12]
  return pillar(stem, branch)
}

function baseStemForYinMonth(yearStem: Stem): Stem {
  // 甲/己年 寅月丙; 乙/庚年 寅月戊; 丙/辛年 寅月庚; 丁/壬年 寅月壬; 戊/癸年 寅月甲
  const i = STEMS.indexOf(yearStem)
  if (i === 0 || i === 5) return 'Bing'
  if (i === 1 || i === 6) return 'Wu'
  if (i === 2 || i === 7) return 'Geng'
  if (i === 3 || i === 8) return 'Ren'
  return 'Jia' // i === 4 || i === 9
}

function getMonthPillar(dtUTC: Date, yearStem: Stem): Pillar {
  const info = getMonthInfoUTC(dtUTC)
  const branch = info.branch
  const monthNum = info.monthNumber // 11..12 or 1..10
  // Compute month stem: base at 寅月 + (monthNum-1)
  const baseStem = baseStemForYinMonth(yearStem)
  const idx = (STEMS.indexOf(baseStem) + (monthNum - 1)) % 10
  const stem = STEMS[idx]
  return pillar(stem, branch)
}

function jdnUTC(dtUTC: Date): number {
  // Julian Day Number for UTC date/time
  const y = dtUTC.getUTCFullYear()
  let m = dtUTC.getUTCMonth() + 1
  const D = dtUTC.getUTCDate()
  const a = Math.floor((14 - m) / 12)
  const y2 = y + 4800 - a
  const m2 = m + 12 * a - 3
  const JDN = D + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045
  return JDN
}

function getDayPillar(dtUTC: Date): Pillar {
  const J = jdnUTC(dtUTC)
  // Sexagenary mapping from JDN; widely used approximation:
  const stem = STEMS[((J + 9) % 10 + 10) % 10]
  const branch = BRANCHES[((J + 1) % 12 + 12) % 12]
  return pillar(stem, branch)
}

function getHourPillar(dtUTC: Date, dayStem: Stem): Pillar {
  // Use UTC hour as requested (reverse localtime decision)
  const hour = dtUTC.getUTCHours()
  const branch = BRANCHES[Math.floor(((hour + 1) % 24) / 2)] // Zi=23:00-00:59
  const dayStemIndex = STEMS.indexOf(dayStem)
  const stem = STEMS[(dayStemIndex * 2 + BRANCHES.indexOf(branch)) % 10]
  return pillar(stem, branch)
}

export function computeZiPing(input: ZiPingInput): ZiPingOutput {
  // Note: timezone is not yet applied; future version will use local civil time for hour pillar and solar terms for year/month.
  const dt = new Date(input.iso)
  if (Number.isNaN(dt.getTime())) throw new Error('Invalid ISO date/time')

  const year = getYearPillar(dt)
  const month = getMonthPillar(dt, year.stem)
  const day = getDayPillar(dt)
  const hour = input.hasTime ? getHourPillar(dt, day.stem) : undefined

  const dayMaster = day.stem
  const accuracy: 'full' | 'partial' = input.hasTime ? 'full' : 'partial'

  return { pillars: { year, month, day, hour }, dayMaster, accuracy }
}

export function pillarElements(p: Pillar) {
  return [STEM_TO_ELEMENT[p.stem], BRANCH_TO_ELEMENT[p.branch]] as const
}
