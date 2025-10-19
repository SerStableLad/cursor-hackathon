import { describe, expect, it } from 'vitest'

import { buildCharacterCards } from '../builder'
import type { DerivedSnapshot } from '@/lib/zod-schemas/derived'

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
    elementFromGrids: { wood: 1, fire: 1, earth: 3, metal: 2, water: 1 },
    auspicious: { tiange: true, dige: true, renge: true, waige: true, zongge: true },
  },
  accuracy: 'partial',
}

describe('buildCharacterCards', () => {
  it('derives SWOT cards with BaZi provenance from a derived snapshot', () => {
    const cards = buildCharacterCards(sampleSnapshot)
    expect(cards).toHaveLength(5)

    for (const card of cards) {
      expect(card.sourceBadges).toEqual([{ label: 'BaZi profile', source: 'bazi' }])
      expect(card.strengths[0]?.source).toBe('bazi')
      expect(card.weaknesses[0]?.source).toBe('bazi')
      expect(card.opportunities[0]?.source).toBe('bazi')
      expect(card.pitfalls[0]?.source).toBe('bazi')
      expect(card.summary.endsWith('.')).toBe(true)
    }

    const health = cards.find((card) => card.area === 'health')
    expect(health).toBeDefined()
    expect(health?.strengths[0]?.text).toMatch(/Wood/i)
    expect(health?.weaknesses[0]?.text).toMatch(/metal/i)
    expect(health?.opportunities[0]?.text).toMatch(/earth/i)
    expect(health?.pitfalls[0]?.text).toMatch(/metal/i)
    expect(health?.summary).toMatch(/Wood/i)
    expect(health?.summary).toMatch(/Metal/i)
  })
})

