import { describe, it, expect } from 'vitest'
import { generate } from '../lib/rules/daily'
import type { DerivedSnapshot } from '../lib/zod-schemas/derived'
import { ELEMENT_EMOJIS } from '../../convex/utils'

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

describe('dailyRules.generate', () => {
  it('produces 3–5 tasks with valid element emojis and minutes within 5–20', () => {
    const out = generate({ derivedSnapshot: sampleSnapshot as any, weekTag: '2025-W36' })
    expect(out.tasks.length).toBeGreaterThanOrEqual(3)
    expect(out.tasks.length).toBeLessThanOrEqual(5)
    for (const t of out.tasks) {
      expect(ELEMENT_EMOJIS.includes(t.elementEmoji)).toBe(true)
      expect(t.minutes).toBeGreaterThanOrEqual(5)
      expect(t.minutes).toBeLessThanOrEqual(20)
    }
  })

  it('is deterministic by seed', () => {
    const a = generate({ derivedSnapshot: sampleSnapshot as any, weekTag: '2025-W36' })
    const b = generate({ derivedSnapshot: sampleSnapshot as any, weekTag: '2025-W36' })
    expect(a).toEqual(b)
  })
})

