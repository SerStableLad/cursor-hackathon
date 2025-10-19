import { ForecastInsights } from '../zod-schemas/forecast'
import { sanitizeForecastInsights } from './safety'
import { formatErrorForTelemetry } from './errorFormatting'
import type { Telemetry } from './telemetry'
import type { DerivedSnapshot } from '../zod-schemas/derived'
import type { ZiWeiTimelineEntryData } from '../zod-schemas/ziwei'
import {
  INSIGHT_CATEGORIES,
  buildOpportunity,
  buildRisk,
  ensureCategoryCoverage,
  normalizeCategoryAlias,
  normalizeEvents,
  normalizeStringArray,
  type InsightCategory,
  type NormalizedEvent,
} from './normalizers'

export type ForecastType = 'weekly'

export type LLM = (prompt: string) => Promise<unknown>

export type GenerateForecastArgs = {
  derivedSnapshot: DerivedSnapshot
  type: ForecastType
  period: string // e.g., 2025-09-23, 2025-W36, or 2025-09
  periodStart?: string | null
  ziweiFocus?: ZiWeiTimelineEntryData | null
  llm: LLM
  maxRetries?: number
  telemetry?: Telemetry
}

export async function generateForecast({
  derivedSnapshot,
  type,
  period,
  periodStart = null,
  ziweiFocus = null,
  llm,
  maxRetries = 2,
  telemetry,
}: GenerateForecastArgs) {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
  // Simple prompt; real impl would include safety, examples, and schema
  let lastError: unknown
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const context = ((): string => {
        try {
          if (!derivedSnapshot) return ''
          const pillars = {
            year: `${derivedSnapshot.pillars?.year?.stem ?? ''}-${derivedSnapshot.pillars?.year?.branch ?? ''}`,
            month: `${derivedSnapshot.pillars?.month?.stem ?? ''}-${derivedSnapshot.pillars?.month?.branch ?? ''}`,
            day: `${derivedSnapshot.pillars?.day?.stem ?? ''}-${derivedSnapshot.pillars?.day?.branch ?? ''}`,
            hour: derivedSnapshot.pillars?.hour
              ? `${derivedSnapshot.pillars.hour.stem}-${derivedSnapshot.pillars.hour.branch}`
              : undefined,
          }
          const ctx = {
            dayMaster: derivedSnapshot.dayMaster,
            pillars,
            elementScores: derivedSnapshot.elementScores,
            dominant: derivedSnapshot.imbalanceSummary?.dominant ?? [],
            lacking: derivedSnapshot.imbalanceSummary?.lacking ?? [],
          }
          return ` Context=${JSON.stringify(ctx)}`
        } catch { return '' }
      })()
      const ziweiContext = (() => {
        if (!ziweiFocus) return ''
        try {
          const { weekOf, theme, focus, action, sourceAttribution } = ziweiFocus
          const payload = {
            weekOf,
            theme,
            focus,
            action,
            sourceAttribution: sourceAttribution?.map(({ label, source }) => ({ label, source })) ?? [],
          }
          return ` ZiWeiTiming=${JSON.stringify(payload)}`
        } catch {
          return ''
        }
      })()
      const prompt = `Return a strict JSON object of the form {"categories":[...]}, and nothing else (no markdown).\n` +
        `Each element in categories must be an object with EXACT keys {"category","summary","opportunities","risks","dos","donts","events"}.\n` +
        `- "category" must be one of [health, wealth, career, relationships, personalGrowth].\n` +
        `- Leave "opportunities" empty. Focus instead on making "events" predictive and concrete (e.g., "New mentoring offer at work", "Chance to deepen a romantic connection").\n` +
        `- "risks" must return a single, fully elaborated sentence (2–3 clauses) that names the theme and explains why it matters this period. Keep it practical, grounded, and supportive.\n` +
        `- "dos" and "donts" are arrays of short strings.\n` +
        `- "events" is an array of 2–4 objects {"event":"...","chance":N} describing plausible, near-term happenings during this ${type} period. N is an integer 0–100 representing chance percent. Aim for meaningful momentum signals—work breakthroughs, relationship developments, personal growth inflection points—while avoiding deterministic claims.\n` +
        `- Keep language practical and motivational; avoid medical or financial advice.\n` +
        `Period=${period}. WeekStart=${periodStart ?? period}.` +
        context +
        ziweiContext +
        (attempt > 0 ? ` Fix previous error: ${String(lastError)}` : '')
      const raw = await llm(prompt)
      const parsedJSON = typeof raw === 'string' ? JSON.parse(raw) : raw

      const categories = coerceForecastCategories(parsedJSON)
      const normalizedPayload: unknown = categories
        ? {
            categories: ensureCategoryCoverage(
              categories.map((raw) => normalizeForecastCategory(raw, period)),
              {
                getCategory: (item) => item.category,
                makeFallback: (category) => createForecastFallback(category, period),
              },
            ).map((item, index) => ({
              ...item,
              category: INSIGHT_CATEGORIES[index],
              opportunities: item.opportunities.slice(0, 5),
              events: item.events.slice(0, 6),
            })),
          }
        : parsedJSON

      const parsed = ForecastInsights.parse(normalizedPayload)
      telemetry?.event('ai.forecast.success', { type, period, attempt })
      return sanitizeForecastInsights(parsed)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      lastError = message
      const telemetryError = formatErrorForTelemetry(err)
      telemetry?.event('ai.forecast.retry', { type, period, attempt, error: telemetryError })
      console.warn('[ai.generateForecast] validation failure', { attempt, error: message })
      if (attempt === maxRetries) throw err
      await sleep(10 * Math.pow(2, attempt))
    }
  }
  throw new Error('unreachable')
}

type ForecastLLMCategory = Record<string, unknown>

function coerceForecastCategories(input: unknown): ForecastLLMCategory[] | null {
  if (Array.isArray(input)) {
    return input.filter(isRecord)
  }
  if (isRecord(input)) {
    if (Array.isArray(input.categories)) {
      return input.categories.filter(isRecord)
    }
    const fallback =
      (Array.isArray(input.insights) && input.insights) ||
      (Array.isArray(input.data) && input.data) ||
      (Array.isArray(input.items) && input.items)
    if (fallback) {
      return (fallback as unknown[]).filter(isRecord)
    }
    return null
  }
  return null
}

type ForecastCategoryCandidate = {
  category: InsightCategory | undefined
  summary: string
  opportunities: string[]
  risks: string[]
  dos: string[]
  donts: string[]
  events: NormalizedEvent[]
}

function normalizeForecastCategory(
  raw: ForecastLLMCategory,
  period: string,
): ForecastCategoryCandidate {
  const category = normalizeCategoryAlias(raw.category ?? raw.name)
  const summarySource =
    (typeof raw.summary === 'string' && raw.summary) ||
    (typeof raw.overview === 'string' && raw.overview) ||
    ''
  const summary = summarySource.trim()
  const opportunitiesSource =
    raw.opportunities ?? raw.pros ?? raw.opps ?? raw.highlights ?? raw.actions
  const risksSource = raw.risks ?? raw.cons ?? raw.hazards ?? raw.watchouts
  const dosSource = raw.dos ?? raw.do ?? raw.actions
  const dontsSource = raw.donts ?? raw.dont ?? raw.avoid ?? raw.cautions
  const eventsSource = raw.events ?? raw.probabilities ?? raw.likelihoods ?? raw.chances

  const opportunities = normalizeStringArray(opportunitiesSource)
  const normalizedRisk = normalizeStringArray(risksSource)
  const elaboratedRisk = buildRisk(
    normalizedRisk.length > 0 ? normalizedRisk[0] : undefined,
    summary,
    category,
  )

  return {
    category,
    summary: summary.length > 0 ? summary : `General guidance for ${category ?? 'this period'}.`,
    opportunities:
      opportunities.length > 0 ? opportunities.slice(0, 5) : [buildOpportunity(summary, category)],
    risks: elaboratedRisk ? [elaboratedRisk] : [],
    dos: normalizeStringArray(dosSource),
    donts: normalizeStringArray(dontsSource),
    events: normalizeEvents(eventsSource),
  }
}

function createForecastFallback(category: InsightCategory, period: string) {
  const summary = `General guidance for ${category} during ${period}.`
  return {
    category,
    summary,
    opportunities: [buildOpportunity(summary, category)],
    risks: [],
    dos: ['Focus on balance'],
    donts: [],
    events: [] as NormalizedEvent[],
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
