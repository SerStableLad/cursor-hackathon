export type InsightCategory = 'health' | 'wealth' | 'career' | 'relationships' | 'personalGrowth'

export const INSIGHT_CATEGORIES: InsightCategory[] = [
  'health',
  'wealth',
  'career',
  'relationships',
  'personalGrowth',
]

const CATEGORY_ALIASES: Record<string, InsightCategory> = {
  health: 'health',
  wealth: 'wealth',
  career: 'career',
  relationships: 'relationships',
  relationship: 'relationships',
  'personal growth': 'personalGrowth',
  personalgrowth: 'personalGrowth',
  personal_growth: 'personalGrowth',
  personal: 'personalGrowth',
  growth: 'personalGrowth',
}

export function normalizeCategoryAlias(value: unknown): InsightCategory | undefined {
  if (typeof value !== 'string') return undefined
  const key = value.trim().toLowerCase()
  return CATEGORY_ALIASES[key]
}

export function normalizeStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return [value.trim()]
  }
  return []
}

export type NormalizedEvent = { event: string; chance: number }

export function normalizeEvents(value: unknown): NormalizedEvent[] {
  if (!Array.isArray(value)) return []
  const collected: NormalizedEvent[] = []
  for (const raw of value) {
    if (!raw) continue
    if (typeof raw === 'string') {
      const parsed = parseEventAndChance(raw)
      if (parsed.event.length > 0) {
        collected.push({ event: parsed.event, chance: parsed.chance ?? 50 })
      }
      continue
    }
    if (typeof raw === 'object') {
      const candidate = raw as Record<string, unknown>
      const eventValue =
        candidate.event ?? candidate.name ?? candidate.description ?? candidate.summary
      const chanceValue =
        candidate.chance ?? candidate.probability ?? candidate.likelihood ?? candidate.score
      if (typeof eventValue === 'string' && eventValue.trim().length > 0) {
        const parsed = parseEventAndChance(eventValue)
        const chance = normalizeChance(chanceValue) ?? parsed.chance ?? 50
        if (parsed.event.length > 0) {
          collected.push({ event: parsed.event, chance })
        }
      }
    }
  }
  const deduped = new Map<string, NormalizedEvent>()
  for (const item of collected) {
    if (!deduped.has(item.event)) deduped.set(item.event, item)
  }
  return Array.from(deduped.values()).slice(0, 6)
}

export function normalizeChance(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const scaled = value > 1 || value < 0 ? Math.round(value) : Math.round(value * 100)
    return clampChance(scaled)
  }
  if (typeof value === 'string') {
    const percent = value.match(/(\d{1,3})\s*%/)
    if (percent) return clampChance(parseInt(percent[1], 10))
    const coerced = Number(value)
    if (!Number.isNaN(coerced)) return normalizeChance(coerced)
  }
  return null
}

function clampChance(value: number): number {
  return Math.max(0, Math.min(100, value))
}

function parseEventAndChance(value: string): { event: string; chance: number | null } {
  const trimmed = value.trim()
  const match = trimmed.match(/^(.*?)(\d{1,3})\s*%\s*$/)
  if (match) {
    const event = match[1].trim()
    const chance = clampChance(parseInt(match[2], 10))
    return { event, chance }
  }
  return { event: trimmed, chance: null }
}

export function ensureCategoryCoverage<T>(
  candidates: Iterable<T>,
  options: {
    getCategory(item: T): InsightCategory | undefined
    makeFallback(category: InsightCategory): T
  },
): T[] {
  const map = new Map<InsightCategory, T>()
  for (const item of candidates) {
    const category = options.getCategory(item)
    if (category && !map.has(category)) {
      map.set(category, item)
    }
  }
  for (const category of INSIGHT_CATEGORIES) {
    if (!map.has(category)) {
      map.set(category, options.makeFallback(category))
    }
  }
  return INSIGHT_CATEGORIES.map((category) => map.get(category) as T)
}

function prettifyCategory(category: InsightCategory | undefined): string {
  if (!category) return 'week'
  return category.replace(/([A-Z])/g, ' $1').toLowerCase()
}

function truncateSentence(input: string, max = 200): string {
  return input.length > max ? `${input.slice(0, max - 1)}…` : input
}

export function buildOpportunity(summary: string, category: InsightCategory | undefined): string {
  const safeSummary = summary.trim()
  const baseSentence = safeSummary
    .split(/(?<=[.!?])\s+/)
    .find((part) => part.trim().length > 0)
  const label = prettifyCategory(category)
  const core =
    baseSentence && baseSentence.trim().length > 0
      ? baseSentence.trim()
      : `Choose one step that honors your ${label}.`
  return truncateSentence(`Translate this into action: ${core}`)
}

export function buildRisk(
  rawRisk: string | undefined,
  summary: string,
  category: InsightCategory | undefined,
): string | null {
  const trimmedRisk = rawRisk?.trim() ?? ''
  const focus = prettifyCategory(category)
  const supporting =
    summary
      .split(/(?<=[.!?])\s+/)
      .find((part) => part.trim().length > 0)
      ?.trim() ?? ''
  const enrichment =
    supporting.length > 0
      ? supporting
      : `Recalibrate so this ${focus} theme stays sustainable.`
  const combined =
    trimmedRisk.length > 0
      ? `${trimmedRisk.replace(/[.!?]+$/, '')}. ${enrichment}`
      : `Be aware of how this ${focus} focus could overextend you. ${enrichment}`
  const normalized = combined.trim()
  if (normalized.length === 0) return null
  return truncateSentence(normalized)
}
