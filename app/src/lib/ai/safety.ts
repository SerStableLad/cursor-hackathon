import type { ForecastInsights } from '../zod-schemas/forecast'
import type { FengShuiInsights } from '../zod-schemas/fengshui'
import type { OverviewInsights } from '../zod-schemas/overview'

const BANNED = [
  /diagnos(e|is|ing)/i,
  /prescription/i,
  /medical/i,
  /therapy/i,
  /financial advice/i,
  /guarantee/i,
  /cure/i,
  /psycho(logy|logical)/i,
]

function unsafe(text: string): boolean {
  return BANNED.some((re) => re.test(text))
}

export function sanitizeForecastInsights(x: ForecastInsights): ForecastInsights {
  const categories = x.categories.map((c) => ({
    ...c,
    summary: unsafe(c.summary) ? 'General guidance only; seek professional help for specialized topics.' : c.summary,
    opportunities: c.opportunities.filter((s) => !unsafe(s)),
    risks: c.risks.filter((s) => !unsafe(s)),
    dos: c.dos.filter((s) => !unsafe(s)),
    donts: c.donts.filter((s) => !unsafe(s)),
    events: (c.events || [])
      .filter((e) => e && typeof e.event === 'string' && !unsafe(e.event))
      .map((e) => ({ event: e.event, chance: Math.max(0, Math.min(100, Math.round(e.chance))) })),
  }))
  return { categories }
}

export function sanitizeFengShuiInsights(x: FengShuiInsights): FengShuiInsights {
  const recos = x.recos.filter((r) => !unsafe(r.action) && !unsafe(r.rationale))
  return { recos }
}

export function sanitizeOverviewInsights(x: OverviewInsights): OverviewInsights {
  const summary = unsafe(x.summary)
    ? 'General guidance only; seek professional help for specialized topics.'
    : x.summary
  const cards = x.cards.map((c) => ({
    ...c,
    headline: unsafe(c.headline) ? 'Focus on balance' : c.headline,
    insight: unsafe(c.insight) ? 'Small, steady actions restore balance.' : c.insight,
  }))
  return { summary, cards }
}
