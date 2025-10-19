import type { DerivedSnapshot } from '../zod-schemas/derived'
import { OverviewInsights } from '../zod-schemas/overview'
import { sanitizeOverviewInsights } from './safety'
import { formatErrorForTelemetry } from './errorFormatting'
import type { Telemetry } from './telemetry'
import {
  INSIGHT_CATEGORIES,
  ensureCategoryCoverage,
  normalizeCategoryAlias,
  type InsightCategory,
} from './normalizers'

export type LLM = (prompt: string) => Promise<unknown>

export type GenerateOverviewArgs = {
  derivedSnapshot: DerivedSnapshot
  llm: LLM
  maxRetries?: number
  telemetry?: Telemetry
}

function fallbackCards(): { category: InsightCategory; headline: string; insight: string }[] {
  return INSIGHT_CATEGORIES.map((category) => ({
    category,
    headline: category === 'personalGrowth' ? 'Steady your inner compass' : `Focus on ${category}`,
    insight: 'Small, steady actions restore balance.',
  }))
}

type OverviewLLMCard = Record<string, unknown>

type OverviewCardCandidate = {
  category: InsightCategory | undefined
  headline: string
  insight: string
}

export async function generateOverview({ derivedSnapshot: snap, llm, maxRetries = 2, telemetry }: GenerateOverviewArgs) {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
  let lastError: unknown
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const context = ((): string => {
        try {
          const pillars = {
            year: `${snap.pillars?.year?.stem ?? ''}-${snap.pillars?.year?.branch ?? ''}`,
            month: `${snap.pillars?.month?.stem ?? ''}-${snap.pillars?.month?.branch ?? ''}`,
            day: `${snap.pillars?.day?.stem ?? ''}-${snap.pillars?.day?.branch ?? ''}`,
            hour: snap.pillars?.hour
              ? `${snap.pillars.hour.stem}-${snap.pillars.hour.branch}`
              : undefined,
          }
          const ctx = {
            dayMaster: snap.dayMaster,
            pillars,
            elementScores: snap.elementScores,
            dominant: snap.imbalanceSummary?.dominant ?? [],
            lacking: snap.imbalanceSummary?.lacking ?? [],
            nameElements: snap.nameAnalysis?.elementFromGrids ?? {},
          }
          return ` Context=${JSON.stringify(ctx)}`
        } catch { return '' }
      })()

      const prompt = `Return a strict JSON object with EXACT shape {"summary":"...","cards":[...]}, and nothing else (no markdown).\n` +
        `Rules:\n` +
        `- Use Five Elements and BaZi reasoning grounded in: elementScores, dayMaster, and pillars.\n` +
        `- Go deeper on strong vs. weak element affinity. Interpret elementScores as affinities (0–100) and use the following concise meanings when relevant:\n` +
        `  • Wood — Strong: growth, initiative, planning; Weak: indecision, stagnation, scattered starts.\n` +
        `  • Fire — Strong: visibility, enthusiasm, influence; Weak: low drive, isolation, inconsistency.\n` +
        `  • Earth — Strong: stability, support, follow‑through; Weak: worry, over‑responsibility, loose boundaries.\n` +
        `  • Metal — Strong: clarity, discipline, standards; Weak: disorganization, difficulty finishing, self‑criticism.\n` +
        `  • Water — Strong: adaptability, reflection, strategy; Weak: fearfulness, rumination, lack of momentum.\n` +
        `- Where helpful, briefly reference the cycles: Generating Wood→Fire→Earth→Metal→Water→Wood; Controlling Wood⊣Earth, Earth⊣Water, Water⊣Fire, Fire⊣Metal, Metal⊣Wood. Keep it short.\n` +
        `- In the summary, explain what the user's dominant vs. lacking elements imply (one sentence), then end with a final sentence starting with \"Name influence:\" explaining how the person's name element balance (from nameElements) enhances or stabilizes their energies.\n` +
        `- Avoid medical or financial claims; keep guidance practical and motivational.\n` +
        `- cards must have exactly five items with unique categories from [health, wealth, career, relationships, personalGrowth].\n` +
        `- Each card requires a short, specific \"headline\" and a 1–3 sentence \"insight\" that (a) interprets how the user's strong/weak elements tend to show up in that category, and (b) gives one balancing action, optionally tying to generating/controlling cycles.\n` +
        `- Keep language concise and clear.\n` +
        context + (attempt > 0 ? ` Fix previous error: ${String(lastError)}` : '')

      const raw = await llm(prompt)
      const parsedJSON = typeof raw === 'string' ? JSON.parse(raw) : raw

      const summaryText =
        extractOverviewSummary(parsedJSON) ?? buildFallbackOverviewSummary(snap)
      const cardsSource = coerceOverviewCards(parsedJSON)
      const normalizedCards = ensureCategoryCoverage(
        (cardsSource ?? []).map((card) => normalizeOverviewCard(card)),
        {
          getCategory: (item) => item.category,
          makeFallback: (category) => createOverviewFallback(category),
        },
      ).map((card, index) => ({
        category: INSIGHT_CATEGORIES[index],
        headline: card.headline,
        insight: card.insight,
      }))

      const normalizedPayload = {
        summary: summaryText,
        cards: normalizedCards,
      }

      const parsed = OverviewInsights.parse(normalizedPayload)
      telemetry?.event('ai.overview.success', { attempt })
      return sanitizeOverviewInsights(parsed)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      lastError = message
      const telemetryError = formatErrorForTelemetry(err)
      telemetry?.event('ai.overview.retry', { attempt, error: telemetryError })
      console.warn('[ai.generateOverview] validation failure', { attempt, error: message })
      if (attempt === maxRetries) {
        return {
          summary: buildFallbackOverviewSummary(snap),
          cards: fallbackCards(),
        }
      }
      await sleep(10 * Math.pow(2, attempt))
    }
  }
  throw new Error('unreachable')
}

function extractOverviewSummary(input: unknown): string | null {
  if (typeof input === 'string' && input.trim().length > 0) {
    return input.trim()
  }
  if (!isRecord(input)) return null
  const record = input as Record<string, unknown>
  const summary = record.summary ?? record.overview
  if (typeof summary === 'string' && summary.trim().length > 0) {
    return summary.trim()
  }
  return null
}

function coerceOverviewCards(input: unknown): OverviewLLMCard[] | null {
  if (Array.isArray(input)) {
    return input.filter(isRecord)
  }
  if (!isRecord(input)) return null
  const record = input as Record<string, unknown>
  const candidate =
    record.cards ?? record.items ?? record.categories ?? record.data ?? null
  if (Array.isArray(candidate)) {
    return candidate.filter(isRecord)
  }
  return null
}

function normalizeOverviewCard(raw: OverviewLLMCard): OverviewCardCandidate {
  const category = normalizeCategoryAlias(raw.category ?? raw.name)
  const headlineSource =
    (typeof raw.headline === 'string' && raw.headline.trim()) ||
    (typeof raw.title === 'string' && raw.title.trim()) ||
    ''
  const insightSource =
    (typeof raw.insight === 'string' && raw.insight.trim()) ||
    (typeof raw.summary === 'string' && raw.summary.trim()) ||
    (typeof raw.overview === 'string' && raw.overview.trim()) ||
    ''
  const fallbackHeadline =
    category === 'personalGrowth'
      ? 'Steady your inner compass'
      : category
      ? `Focus on ${category}`
      : 'Focus on balance'
  const fallbackInsight = 'Small, steady actions restore balance.'
  return {
    category,
    headline: headlineSource.length > 0 ? headlineSource : fallbackHeadline,
    insight: insightSource.length > 0 ? insightSource : fallbackInsight,
  }
}

function createOverviewFallback(category: InsightCategory): OverviewCardCandidate {
  return {
    category,
    headline: category === 'personalGrowth' ? 'Steady your inner compass' : `Focus on ${category}`,
    insight: 'Small, steady actions restore balance.',
  }
}

function buildFallbackOverviewSummary(snapshot: DerivedSnapshot): string {
  const dominant = (snapshot.imbalanceSummary?.dominant ?? []).join(', ') || '—'
  const lacking = (snapshot.imbalanceSummary?.lacking ?? []).join(', ') || '—'
  const nameEl = snapshot.nameAnalysis?.elementFromGrids ?? {}
  const nameSummary = Object.entries(nameEl)
    .filter(([, value]) => typeof value === 'number' && value > 0)
    .sort((a, b) => {
      const bVal = typeof b[1] === 'number' ? b[1] : 0
      const aVal = typeof a[1] === 'number' ? a[1] : 0
      return bVal - aVal
    })
    .slice(0, 2)
    .map(([key]) => key)
    .join(', ')
  return `Balance flows where ${dominant} is strong; attend to ${lacking} to steady your path. Name influence: your name emphasizes ${nameSummary || 'subtle balancing'}, which can support steadiness when applied with intention.`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
