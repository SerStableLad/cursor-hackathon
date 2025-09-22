import type { DerivedSnapshot } from '../zod-schemas/derived'
import { validateDerivedSnapshot } from '../zod-schemas/derived'
import { analyzeName } from './nameAnalysis'
import { computeZiPing } from './ziPing'
import { normalizeScores, scoreElements, summarize } from './scoring'

export type SnapshotInput = {
  name: string
  birthISODate: string // YYYY-MM-DD
  birthISOTime?: string // HH:mm or HH:mm:ss
  timezone: string // IANA
  options?: { surnameLength?: 1 | 2 }
}

// Simple in-memory memoization to avoid recomputation while editing the form.
const SNAPSHOT_CACHE = new Map<string, DerivedSnapshot>()

function cacheKey(input: SnapshotInput): string {
  return JSON.stringify({
    n: input.name,
    d: input.birthISODate,
    t: input.birthISOTime || null,
    z: input.timezone,
    o: input.options?.surnameLength ?? 1,
  })
}

export function __clearSnapshotCache() {
  SNAPSHOT_CACHE.clear()
}

export function computeDerivedSnapshot(input: SnapshotInput): DerivedSnapshot {
  const key = cacheKey(input)
  const cached = SNAPSHOT_CACHE.get(key)
  if (cached) return cached

  const hasTime = Boolean(input.birthISOTime)
  const iso = input.birthISOTime
    ? `${input.birthISODate}T${input.birthISOTime}${/Z|[+-]\d\d:?\d\d$/.test(input.birthISOTime) ? '' : 'Z'}`
    : `${input.birthISODate}T00:00:00Z`

  // Hour pillar uses UTC hour (not localtime) per current requirement.
  const zi = computeZiPing({ iso, timezone: input.timezone, hasTime })
  const rawScores = scoreElements(zi.pillars)
  const elementScores = normalizeScores(rawScores)
  const imbalanceSummary = summarize(elementScores)
  const nameAnalysis = analyzeName({ fullName: input.name, options: input.options })

  const snapshot: DerivedSnapshot = {
    pillars: zi.pillars,
    dayMaster: zi.dayMaster,
    elementScores,
    imbalanceSummary,
    nameAnalysis,
    accuracy: zi.accuracy,
  }

  const v = validateDerivedSnapshot(snapshot)
  if (v.ok !== true) throw new Error(`DerivedSnapshot validation failed: ${v.errors.join(', ')}`)
  SNAPSHOT_CACHE.set(key, snapshot)
  return snapshot
}
