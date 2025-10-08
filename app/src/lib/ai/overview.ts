import type { DerivedSnapshot } from '../zod-schemas/derived'
import { OverviewInsights } from '../zod-schemas/overview'
import { sanitizeOverviewInsights } from './safety'
import { formatErrorForTelemetry } from './errorFormatting'
import type { Telemetry } from './telemetry'

export type LLM = (prompt: string) => Promise<unknown>

export type GenerateOverviewArgs = {
  derivedSnapshot: DerivedSnapshot
  llm: LLM
  maxRetries?: number
  telemetry?: Telemetry
}

const REQUIRED: Array<'health'|'wealth'|'career'|'relationships'|'personalGrowth'> = [
  'health','wealth','career','relationships','personalGrowth'
]

function fallbackCards(): { category: typeof REQUIRED[number]; headline: string; insight: string }[] {
  return REQUIRED.map((category) => ({
    category,
    headline: category === 'personalGrowth' ? 'Steady your inner compass' : `Focus on ${category}`,
    insight: 'Small, steady actions restore balance.',
  }))
}

export async function generateOverview({ derivedSnapshot: snap, llm, maxRetries = 2, telemetry }: GenerateOverviewArgs) {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
  let lastError: any
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const context = ((): string => {
        try {
          const pillars = {
            year: `${snap.pillars?.year?.stem ?? ''}-${snap.pillars?.year?.branch ?? ''}`,
            month: `${snap.pillars?.month?.stem ?? ''}-${snap.pillars?.month?.branch ?? ''}`,
            day: `${snap.pillars?.day?.stem ?? ''}-${snap.pillars?.day?.branch ?? ''}`,
            hour: snap.pillars?.hour ? `${(snap as any).pillars.hour.stem}-${(snap as any).pillars.hour.branch}` : undefined,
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

      // Coerce common variants into the expected schema shape
      let obj: unknown = parsedJSON
      if (parsedJSON && typeof parsedJSON === 'object') {
        const anyObj = parsedJSON as any
        if (!('summary' in anyObj) && 'overview' in anyObj) {
          anyObj.summary = anyObj.overview
        }
        if (!('cards' in anyObj)) {
          const maybe = anyObj.items || anyObj.categories
          if (Array.isArray(maybe)) anyObj.cards = maybe
        }
        obj = anyObj
      }

      // Normalize card shapes and categories
      if (obj && typeof obj === 'object') {
        const anyObj = obj as any
        if (Array.isArray(anyObj.cards)) {
          const aliases: Record<string, typeof REQUIRED[number]> = {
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
          const mapped = anyObj.cards.map((c: any) => {
            const rawName: string | undefined = c?.category ?? c?.name
            const key = typeof rawName === 'string' ? rawName.trim().toLowerCase() : ''
            const category = aliases[key]
            return {
              category,
              headline: String(c?.headline ?? c?.title ?? ''),
              insight: String(c?.insight ?? c?.summary ?? c?.overview ?? ''),
            }
          })
          // Deduplicate and keep only valid categories
          const byCat = new Map<string, any>()
          for (const it of mapped) {
            if (it.category && !byCat.has(it.category)) byCat.set(it.category, it)
          }
          // Fill missing categories
          for (const cat of REQUIRED) {
            if (!byCat.has(cat)) {
              byCat.set(cat, {
                category: cat,
                headline: cat === 'personalGrowth' ? 'Steady your inner compass' : `Focus on ${cat}`,
                insight: 'Small, steady actions restore balance.',
              })
            }
          }
          anyObj.cards = REQUIRED.map((c) => byCat.get(c))
          obj = anyObj
        }
      }

      const parsed = OverviewInsights.parse(obj)
      telemetry?.event('ai.overview.success', { attempt })
      return sanitizeOverviewInsights(parsed)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      lastError = message
      const telemetryError = formatErrorForTelemetry(err)
      telemetry?.event('ai.overview.retry', { attempt, error: telemetryError })
      console.warn('[ai.generateOverview] validation failure', { attempt, error: message })
      if (attempt === maxRetries) {
        // On final failure, return a minimal safe fallback
        const dominant = (snap.imbalanceSummary?.dominant || []).join(', ') || '—'
        const lacking = (snap.imbalanceSummary?.lacking || []).join(', ') || '—'
        const nameEl = snap.nameAnalysis?.elementFromGrids || {}
        const nameSummary = Object.entries(nameEl)
          .filter(([, v]) => typeof v === 'number' && v > 0)
          .sort((a, b) => (b[1] as number) - (a[1] as number))
          .slice(0, 2)
          .map(([k]) => k)
          .join(', ')
        return {
          summary: `Balance flows where ${dominant} is strong; attend to ${lacking} to steady your path. Name influence: your name emphasizes ${nameSummary || 'subtle balancing'}, which can support steadiness when applied with intention.`,
          cards: fallbackCards(),
        }
      }
      await sleep(10 * Math.pow(2, attempt))
    }
  }
  throw new Error('unreachable')
}
