import type { DerivedSnapshot, Element, Pillar } from '../zod-schemas/derived'
import { BRANCH_TO_ELEMENT } from './data/branches'
import { STEM_TO_ELEMENT } from './data/stems'

type Scores = Record<Element, number>

const ZERO: Scores = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 }

/**
 * Transparent scoring weights for pillars and seasonal adjustments.
 * Adjust in future iterations and keep tests stable via goldens.
 */
export const SCORE_WEIGHTS = {
  pillar: {
    stem: 3,
    branchMain: 2,
    branchSecondary: 1,
  },
  seasonalBoost: {} as Partial<Record<Element, number>>,
} as const

function add(scores: Scores, el: Element, w: number) {
  scores[el] += w
}

export function scoreElements(pillars: {
  year: Pillar
  month: Pillar
  day: Pillar
  hour?: Pillar
}): Scores {
  const s: Scores = { ...ZERO }

  const list = [pillars.year, pillars.month, pillars.day]
  if (pillars.hour) list.push(pillars.hour)

  for (const p of list) {
    add(s, STEM_TO_ELEMENT[p.stem] as Element, SCORE_WEIGHTS.pillar.stem)
    // branch main element (first hidden stem’s element approximated by branch element)
    add(s, BRANCH_TO_ELEMENT[p.branch] as Element, SCORE_WEIGHTS.pillar.branchMain)
    // secondary/tertiary hidden stems → weight 1 each (approximate by using branch element again)
    if (p.hiddenStems.length > 1) add(s, BRANCH_TO_ELEMENT[p.branch] as Element, SCORE_WEIGHTS.pillar.branchSecondary)
    if (p.hiddenStems.length > 2) add(s, BRANCH_TO_ELEMENT[p.branch] as Element, SCORE_WEIGHTS.pillar.branchSecondary)
  }

  // Seasonal boost placeholder (can be derived from month branch later)
  for (const [el, w] of Object.entries(SCORE_WEIGHTS.seasonalBoost) as [Element, number][]) add(s, el, w)

  return s
}

export function normalizeScores(raw: Scores): Scores {
  const total = Object.values(raw).reduce((a, b) => a + b, 0) || 1
  const scaled: Scores = { ...ZERO }
  const percentages = (Object.entries(raw) as [Element, number][]).map(([el, v]) => [el, (v / total) * 100] as const)
  let acc = 0
  // round to integers while keeping total ≈ 100
  for (let i = 0; i < percentages.length; i++) {
    const [el, val] = percentages[i]
    let rounded = Math.round(val)
    if (i === percentages.length - 1) {
      // adjust last to make sum = 100
      rounded = Math.max(0, 100 - acc)
    }
    scaled[el] = rounded
    acc += rounded
  }
  return scaled
}

export function summarize(scores: Scores): DerivedSnapshot['imbalanceSummary'] {
  const entries = Object.entries(scores) as [Element, number][]
  const byHigh = [...entries].sort((a, b) => b[1] - a[1])
  const byLow = [...entries].sort((a, b) => a[1] - b[1])
  const dominant = [byHigh[0][0], byHigh[1][0]].filter(Boolean) as Element[]
  const lacking = [byLow[0][0], byLow[1][0]].filter(Boolean) as Element[]
  return { dominant, lacking, comment: '' }
}
