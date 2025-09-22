import { describe, it, expect } from 'vitest'
import { compute } from '../lib/overview'
import type { DerivedSnapshot } from '../lib/zod-schemas/derived'

const sampleSnapshot: DerivedSnapshot = {
  pillars: {
    year: { stem: 'Jia', branch: 'Zi', hiddenStems: ['Jia'] },
    month: { stem: 'Yi', branch: 'Chou', hiddenStems: ['Yi'] },
    day: { stem: 'Bing', branch: 'Yin', hiddenStems: ['Bing'] },
  },
  dayMaster: 'Jia',
  elementScores: { wood: 60, fire: 15, earth: 10, metal: 8, water: 7 },
  imbalanceSummary: { dominant: ['wood'], lacking: ['metal'], comment: '' },
  nameAnalysis: {
    tiange: 1,
    dige: 1,
    renge: 1,
    waige: 1,
    zongge: 1,
    elementFromGrids: { wood: 1, fire: 1, earth: 1, metal: 1, water: 1 },
    auspicious: { tiange: true, dige: true, renge: true, waige: true, zongge: true },
  },
  accuracy: 'partial',
}

describe('overview.compute', () => {
  it('returns deterministic cards and summary', () => {
    const a = compute(sampleSnapshot)
    const b = compute(sampleSnapshot)
    expect(a).toEqual(b)
    expect(a.cards.length).toBe(5)
    expect(a.summary).toMatch(/Balance flows/)
  })
})

