import { describe, it, expect } from 'vitest'
import { generateFengShui } from '../lib/ai/fengshui'
import { FengShuiInsights } from '../lib/zod-schemas/fengshui'
import { DerivedSnapshot } from '../lib/zod-schemas/derived'

const sampleSnapshot: DerivedSnapshot = {
  pillars: {
    year: { stem: 'Jia', branch: 'Zi', hiddenStems: ['Jia'] },
    month: { stem: 'Yi', branch: 'Chou', hiddenStems: ['Yi'] },
    day: { stem: 'Bing', branch: 'Yin', hiddenStems: ['Bing'] },
  },
  dayMaster: 'Jia',
  elementScores: { wood: 50, fire: 20, earth: 10, metal: 10, water: 10 },
  imbalanceSummary: { dominant: ['wood'], lacking: ['earth'], comment: '' },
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

function makeLLM() {
  return async () => ({
    recos: [
      { area: 'bedroom', action: 'Open windows in morning', rationale: 'Air flow supports health', priority: 1 },
      { area: 'entrance', action: 'Declutter doorway', rationale: 'Clear qi entry', priority: 2 },
      { area: 'study', action: 'Add desk plant', rationale: 'Wood for growth', priority: 3 },
      { area: 'living', action: 'Warm lighting evening', rationale: 'Soften metal', priority: 4 },
      { area: 'workstation', action: 'Face open space', rationale: 'Support focus', priority: 5 },
      { area: 'bedroom', action: 'Move mirror away from bed', rationale: 'Calmer sleep', priority: 6 },
    ],
  })
}

describe('ai.generateFengShui', () => {
  it('returns 6–10 prioritized recos with rationale and allowed rooms', async () => {
    const res = await generateFengShui({ derivedSnapshot: sampleSnapshot, areas: ['bedroom','entrance','study','living','workstation'], llm: makeLLM() })
    const parsed = FengShuiInsights.safeParse(res)
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.recos.length).toBeGreaterThanOrEqual(6)
      expect(parsed.data.recos.length).toBeLessThanOrEqual(10)
    }
  })
})

