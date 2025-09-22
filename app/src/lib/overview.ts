import type { DerivedSnapshot } from './zod-schemas/derived'
import type { OverviewResult, OverviewCategory, OverviewCard } from './types/overview'

export type OverviewTone = 'sage' | 'neutral'

const CATEGORIES: OverviewCategory[] = ['health', 'wealth', 'career', 'relationships', 'personalGrowth']

function summarize(derived: DerivedSnapshot, tone: OverviewTone): string {
  const dominant = derived.imbalanceSummary.dominant.join(', ') || '—'
  const lacking = derived.imbalanceSummary.lacking.join(', ') || '—'
  if (tone === 'sage') {
    return `Balance flows where ${dominant} is strong; attend to ${lacking} to steady your path.`
  }
  return `Dominant: ${dominant}. Lacking: ${lacking}.`
}

export function compute(derivedSnapshot: DerivedSnapshot, opts?: { tone?: OverviewTone }): OverviewResult {
  const tone = opts?.tone ?? 'sage'
  const cards: OverviewCard[] = CATEGORIES.map((category) => ({
    category,
    headline: category === 'personalGrowth' ? 'Steady your inner compass' : `Focus on ${category}`,
    insight: tone === 'sage'
      ? 'Small, steady actions restore balance.'
      : 'Take small, consistent steps.',
  }))

  return {
    summary: summarize(derivedSnapshot, tone),
    cards,
  }
}

