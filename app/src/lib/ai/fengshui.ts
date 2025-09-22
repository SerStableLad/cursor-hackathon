import { FengShuiInsights, Room } from '../zod-schemas/fengshui'
import { sanitizeFengShuiInsights } from './safety'
import type { Telemetry } from './telemetry'
import type { DerivedSnapshot } from '../zod-schemas/derived'

export type LLM = (prompt: string) => Promise<unknown>

export type GenerateFengShuiArgs = {
  derivedSnapshot: DerivedSnapshot
  areas: Array<Room>
  inputs?: Record<string, unknown>
  llm: LLM
  maxRetries?: number
  telemetry?: Telemetry
}

export async function generateFengShui({ derivedSnapshot: _derivedSnapshot, areas, inputs: _inputs, llm, maxRetries = 2, telemetry }: GenerateFengShuiArgs) {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
  let lastError: any
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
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
            nameElements: snap.nameAnalysis?.elementFromGrids ?? {},
          }
          return ` Context=${JSON.stringify(ctx)}`
        } catch { return '' }
      })()

      const prompt = `Return a strict JSON object of the form {"recos": [...]}, and nothing else (no markdown).\n` +
        `Each item in recos must be {"area":"bedroom|entrance|study|living|workstation","action":"...","rationale":"...","priority":N} with unique integer priorities 1–10. Provide 6–10 items tailored to areas=[${areas.join(', ')}].\n` +
        `Conditioning (use briefly, don't repeat verbatim):` +
        context + `\n` +
        `Requirements:\n` +
        `- Ground recommendations in BaZi: use dayMaster, pillars, and elementScores (dominant vs. lacking) to choose enhancements that feed weak elements (generating cycle) and soften over-dominant ones (controlling cycle).\n` +
        `- Incorporate the Chinese name's element balance (nameElements): if it strongly supports a weak element, allow smaller physical changes; if it opposes, suggest a clearer environmental cue.\n` +
        `- Keep actions practical and reversible: color/material accents, lighting/airflow, declutter/layout, plants/water features (scale appropriately), symbols/shapes; avoid renovations, structural changes, or compass math.\n` +
        `- Make rationale 1–2 sentences referencing the element logic (e.g., "add blue/flow for Water to support a Wood day master" or "Metal trims to contain excess Wood").\n` +
        `- Match each recommendation's area to the provided areas list.\n` +
        `- Safety: no medical or financial claims.\n` +
        (attempt > 0 ? ` Fix previous error: ${String(lastError)}` : '')
      const raw = await llm(prompt)
      const parsedJSON = typeof raw === 'string' ? JSON.parse(raw) : raw
      // Coerce common variants to the expected shape
      let obj: unknown = parsedJSON
      if (Array.isArray(parsedJSON)) {
        obj = { recos: parsedJSON }
      } else if (parsedJSON && typeof parsedJSON === 'object' && !('recos' in (parsedJSON as any))) {
        const maybe = (parsedJSON as any).recommendations || (parsedJSON as any).items
        if (Array.isArray(maybe)) obj = { recos: maybe }
      }
      const parsed = FengShuiInsights.parse(obj)
      telemetry?.event('ai.fengshui.success', { areas: areas.join(','), attempt })
      return sanitizeFengShuiInsights(parsed)
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err)
      telemetry?.event('ai.fengshui.retry', { areas: areas.join(','), attempt, error: String(lastError).slice(0, 120) })
      console.warn('[ai.generateFengShui] validation failure', { attempt, error: lastError })
      if (attempt === maxRetries) throw err
      await sleep(10 * Math.pow(2, attempt))
    }
  }
  throw new Error('unreachable')
}
