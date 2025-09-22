import { getStroke } from './data/kangxi-strokes'
import type { NameGrid } from '../zod-schemas/derived'

function isTruthyEnv(v: unknown): boolean {
  if (v == null) return false
  const s = String(v).toLowerCase()
  return s === '1' || s === 'true' || s === 'yes'
}

function readEnv(key: string): string | undefined {
  const viteEnv = (import.meta as any)?.env
  if (viteEnv && typeof viteEnv === 'object' && key in viteEnv) {
    return (viteEnv as any)[key]
  }
  if (typeof process !== 'undefined' && (process as any)?.env) {
    return (process as any).env?.[key]
  }
  return undefined
}

const EXT_A = isTruthyEnv(readEnv('UNIHAN_INCLUDE_EXT_A'))
const CN_REGEX = EXT_A ? /[\u3400-\u4dbf\u4e00-\u9fff]/ : /[\u4e00-\u9fff]/

export type AnalyzeNameInput = {
  fullName: string // Chinese characters only
  options?: { surnameLength?: 1 | 2 }
}

function isChineseName(s: string): boolean {
  return s.length > 0 && Array.from(s).every((c) => CN_REGEX.test(c))
}

function lastDigit(n: number): number {
  return Math.abs(n) % 10
}

function elementFromNumber(n: number) {
  const d = lastDigit(n)
  if (d === 1 || d === 2) return 'wood'
  if (d === 3 || d === 4) return 'fire'
  if (d === 5 || d === 6) return 'earth'
  if (d === 7 || d === 8) return 'metal'
  return 'water' // 9 or 0
}

function isAuspicious(_n: number): boolean {
  // Placeholder: keep boolean present; scoring handled elsewhere/AI narratives later.
  // Simple rule of thumb: treat numbers ending in 1,3,5,6,7,8 as auspicious.
  const d = lastDigit(_n)
  return [1, 3, 5, 6, 7, 8].includes(d)
}

export function analyzeName(input: AnalyzeNameInput): NameGrid {
  const { fullName, options } = input
  if (!isChineseName(fullName)) {
    throw new Error('Name must be Chinese characters only (CJK Unified Ideographs).')
  }
  const surnameLen = options?.surnameLength ?? 1
  const chars = Array.from(fullName)
  if (chars.length < surnameLen + 1) throw new Error('Full name too short for given surname length')

  const surname = chars.slice(0, surnameLen)
  const given = chars.slice(surnameLen)

  const surnameStrokes = surname.reduce((sum, c) => sum + getStroke(c), 0)
  const givenStrokes = given.reduce((sum, c) => sum + getStroke(c), 0)
  const zongge = surnameStrokes + givenStrokes

  // Wuge formulas
  const tiange = surnameStrokes + 1
  const renge = getStroke(surname[surname.length - 1]) + getStroke(given[0])
  const dige = given.length === 1 ? givenStrokes + 1 : givenStrokes
  let waige = zongge - renge + 1
  // Special case: 1-char surname + 1-char given → Waige=2
  if (surname.length === 1 && given.length === 1) waige = 2

  // Element tallies based on the five grids
  const grids = [tiange, dige, renge, waige, zongge]
  const elementFromGrids = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 } as const
  const ef: Record<keyof typeof elementFromGrids, number> = { ...elementFromGrids }
  for (const g of grids) {
    const el = elementFromNumber(g) as keyof typeof ef
    ef[el] += 1
  }

  const auspicious = {
    tiange: isAuspicious(tiange),
    dige: isAuspicious(dige),
    renge: isAuspicious(renge),
    waige: isAuspicious(waige),
    zongge: isAuspicious(zongge),
  }

  return {
    tiange,
    dige,
    renge,
    waige,
    zongge,
    elementFromGrids: ef as NameGrid['elementFromGrids'],
    auspicious,
  }
}
