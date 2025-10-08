import { ForecastInsights } from '../zod-schemas/forecast'
import { sanitizeForecastInsights } from './safety'
import { formatErrorForTelemetry } from './errorFormatting'
import type { Telemetry } from './telemetry'
import type { DerivedSnapshot } from '../zod-schemas/derived'

export type ForecastType = 'daily' | 'weekly' | 'monthly' | 'yearly'

export type LLM = (prompt: string) => Promise<unknown>

export type GenerateForecastArgs = {
  derivedSnapshot: DerivedSnapshot
  type: ForecastType
  period: string // e.g., 2025-09-23, 2025-W36, or 2025-09
  llm: LLM
  maxRetries?: number
  telemetry?: Telemetry
}

export async function generateForecast({
  derivedSnapshot: _derivedSnapshot, // currently unused in prompt; reserved for future conditioning
  type,
  period,
  llm,
  maxRetries = 2,
  telemetry,
}: GenerateForecastArgs) {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
  // Simple prompt; real impl would include safety, examples, and schema
  let lastError: any
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const buildOpportunity = (summary: string, category: string | undefined): string => {
        const safeSummary = (summary ?? '').trim()
        const baseSentence = safeSummary.split(/(?<=[.!?])\s+/).find((part) => part.trim().length > 0)
        const label = category ? category.replace(/([A-Z])/g, ' $1').toLowerCase() : 'week'
        const core = baseSentence ? baseSentence.trim() : `Choose one step that honors your ${label}.`
        const prefixed = `Translate this into action: ${core}`
        return prefixed.length > 200 ? `${prefixed.slice(0, 197)}…` : prefixed
      }

      const buildRisk = (rawRisk: string | undefined, summary: string, category: string | undefined): string | null => {
        const trimmedRisk = (rawRisk ?? '').trim()
        const focus = category ? category.replace(/([A-Z])/g, ' $1').toLowerCase() : 'week'
        const supporting = (summary ?? '')
          .split(/(?<=[.!?])\s+/)
          .find((part) => part.trim().length > 0) ?? ''
        const enrichment = supporting.length > 0 ? supporting.trim() : `Recalibrate so this week's ${focus} theme stays sustainable.`
        const combined = trimmedRisk.length > 0
          ? `${trimmedRisk.replace(/[.!?]+$/, '')}. ${enrichment}`
          : `Be aware of how this ${focus} focus could overextend you. ${enrichment}`
        const normalized = combined.trim()
        if (normalized.length === 0) return null
        return normalized.length > 200 ? `${normalized.slice(0, 197)}…` : normalized
      }

      const context = ((): string => {
        try {
          const snap: any = _derivedSnapshot as any
          if (!snap) return ''
          const pillars = {
            year: `${snap.pillars?.year?.stem ?? ''}-${snap.pillars?.year?.branch ?? ''}`,
            month: `${snap.pillars?.month?.stem ?? ''}-${snap.pillars?.month?.branch ?? ''}`,
            day: `${snap.pillars?.day?.stem ?? ''}-${snap.pillars?.day?.branch ?? ''}`,
            hour: snap.pillars?.hour ? `${snap.pillars.hour.stem}-${snap.pillars.hour.branch}` : undefined,
          }
          const ctx = {
            dayMaster: snap.dayMaster,
            pillars,
            elementScores: snap.elementScores,
            dominant: snap.imbalanceSummary?.dominant ?? [],
            lacking: snap.imbalanceSummary?.lacking ?? [],
          }
          return ` Context=${JSON.stringify(ctx)}`
        } catch { return '' }
      })()
      const prompt = `Return a strict JSON object of the form {"categories":[...]}, and nothing else (no markdown).\n` +
        `Each element in categories must be an object with EXACT keys {"category","summary","opportunities","risks","dos","donts","events"}.\n` +
        `- "category" must be one of [health, wealth, career, relationships, personalGrowth].\n` +
        `- Leave "opportunities" empty. Focus instead on making "events" predictive and concrete (e.g., "New mentoring offer at work", "Chance to deepen a romantic connection").\n` +
        `- "risks" must return a single, fully elaborated sentence (2–3 clauses) that names the theme and explains why it matters this period. Keep it practical, grounded, and supportive.\n` +
        `- "dos" and "donts" are arrays of short strings.\n` +
        `- "events" is an array of 2–4 objects {"event":"...","chance":N} describing plausible, near-term happenings during this ${type} period. N is an integer 0–100 representing chance percent. Aim for meaningful momentum signals—work breakthroughs, relationship developments, personal growth inflection points—while avoiding deterministic claims.\n` +
        `- Keep language practical and motivational; avoid medical or financial advice.\n` +
        `Period=${period}.` +
        context +
        (attempt > 0 ? ` Fix previous error: ${String(lastError)}` : '')
      const raw = await llm(prompt)
      const parsedJSON = typeof raw === 'string' ? JSON.parse(raw) : raw

      // Coerce common variants into the expected schema shape
      const aliases: Record<string, 'health'|'wealth'|'career'|'relationships'|'personalGrowth'> = {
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

      function normStringArray(v: unknown): string[] {
        if (Array.isArray(v)) return v.filter((s) => typeof s === 'string') as string[]
        if (typeof v === 'string') return [v]
        return []
      }

      function normChance(n: unknown): number | null {
        if (typeof n === 'number' && isFinite(n)) {
          const v = n <= 1 && n >= 0 ? Math.round(n * 100) : Math.round(n)
          return Math.max(0, Math.min(100, v))
        }
        if (typeof n === 'string') {
          const m = n.match(/(\d{1,3})\s*%/)
          if (m) return Math.max(0, Math.min(100, parseInt(m[1], 10)))
          const asNum = Number(n)
          if (!isNaN(asNum)) return normChance(asNum)
        }
        return null
      }

      function normEvents(v: unknown): Array<{ event: string; chance: number }> {
        if (!Array.isArray(v)) return []
        const out: Array<{ event: string; chance: number }> = []
        for (const it of v) {
          if (!it) continue
          if (typeof it === 'string') {
            // Try to parse "Something 60%"
            const m = it.match(/^(.*?)(\d{1,3})\s*%\s*$/)
            if (m) {
              const event = m[1].trim()
              const chance = Math.max(0, Math.min(100, parseInt(m[2], 10)))
              if (event) out.push({ event, chance })
              continue
            }
            out.push({ event: it, chance: 50 })
            continue
          }
          if (typeof it === 'object') {
            const ev = (it as any).event || (it as any).name || (it as any).description
            const ch = normChance((it as any).chance ?? (it as any).probability ?? (it as any).likelihood)
            if (typeof ev === 'string' && ev.trim()) {
              out.push({ event: ev.trim(), chance: ch ?? 50 })
            }
          }
        }
        // Deduplicate by event string
        const map = new Map<string, { event: string; chance: number }>()
        for (const e of out) {
          if (!map.has(e.event)) map.set(e.event, e)
        }
        return Array.from(map.values()).slice(0, 6)
      }

      let obj: unknown = parsedJSON
      if (Array.isArray(parsedJSON)) {
        obj = { categories: parsedJSON }
      } else if (parsedJSON && typeof parsedJSON === 'object' && !('categories' in (parsedJSON as any))) {
        const anyObj = parsedJSON as any
        const maybe = anyObj.categories || anyObj.insights || anyObj.data || anyObj.items
        if (Array.isArray(maybe)) obj = { categories: maybe }
      }

      if (obj && typeof obj === 'object' && Array.isArray((obj as any).categories)) {
        const REQUIRED: Array<'health'|'wealth'|'career'|'relationships'|'personalGrowth'> = [
          'health','wealth','career','relationships','personalGrowth'
        ]
        const incoming = (obj as any).categories.map((c: any) => {
          const rawName: string | undefined = c?.category ?? c?.name
          const key = typeof rawName === 'string' ? rawName.trim().toLowerCase() : ''
          const category = aliases[key]
          const summary = String(c?.summary ?? c?.overview ?? '')
          const rawOpportunities = normStringArray(c?.opportunities ?? c?.pros ?? c?.opps)
          const opportunities = rawOpportunities.length > 0
            ? rawOpportunities.slice(0, 5)
            : [buildOpportunity(summary, category)]
          const rawRisks = normStringArray(c?.risks ?? c?.cons ?? c?.hazards)
          const elaboratedRisk = buildRisk(rawRisks[0], summary, category)
          return {
            category,
            summary,
            opportunities,
            risks: elaboratedRisk ? [elaboratedRisk] : [],
            dos: normStringArray(c?.dos ?? c?.do ?? c?.actions),
            donts: normStringArray(c?.donts ?? c?.dont ?? c?.avoid),
            events: normEvents(c?.events ?? c?.probabilities ?? c?.likelihoods ?? c?.chances),
          }
        })
        // Deduplicate by category and keep only valid categories
        const byCat = new Map<string, any>()
        for (const it of incoming) {
          if (it.category && !byCat.has(it.category)) byCat.set(it.category, it)
        }
        // Fill missing with safe defaults to ensure exactly 5 categories
        for (const cat of REQUIRED) {
          if (!byCat.has(cat)) {
            const placeholderSummary = `General guidance for ${cat} during ${period}.`
            byCat.set(cat, {
              category: cat,
              summary: placeholderSummary,
              opportunities: [buildOpportunity(placeholderSummary, cat)],
              risks: [],
              dos: ['Focus on balance'],
              donts: [],
              events: [],
            })
          }
        }
        const cats = REQUIRED.map((c) => byCat.get(c))
        obj = { categories: cats }
      }

      const parsed = ForecastInsights.parse(obj)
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
