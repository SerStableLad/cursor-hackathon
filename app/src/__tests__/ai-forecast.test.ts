import { describe, it, expect } from 'vitest'
import { generateForecast } from '../lib/ai/forecast'
import { ForecastInsights } from '../lib/zod-schemas/forecast'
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
    categories: [
      { category: 'health', summary: 'Ok', opportunities: ['Walk'], risks: [], dos: ['Sleep'], donts: [] },
      { category: 'wealth', summary: 'Ok', opportunities: ['Save'], risks: [], dos: ['Budget'], donts: [] },
      { category: 'career', summary: 'Ok', opportunities: ['Focus'], risks: [], dos: ['Prioritize'], donts: [] },
      { category: 'relationships', summary: 'Ok', opportunities: ['Call a friend'], risks: [], dos: ['Listen'], donts: [] },
      { category: 'personalGrowth', summary: 'Ok', opportunities: ['Journal'], risks: [], dos: ['Read'], donts: [] },
    ],
  })
}

describe('ai.generateForecast', () => {
  it('returns five categories with required fields for weekly', async () => {
    const res = await generateForecast({ derivedSnapshot: sampleSnapshot, type: 'weekly', period: '2025-W36', llm: makeLLM() })
    expect(ForecastInsights.safeParse(res).success).toBe(true)
    expect(res.categories).toHaveLength(5)
  })

  it('returns five categories with required fields for monthly', async () => {
    const res = await generateForecast({ derivedSnapshot: sampleSnapshot, type: 'monthly', period: '2025-09', llm: makeLLM() })
    expect(ForecastInsights.safeParse(res).success).toBe(true)
    expect(res.categories).toHaveLength(5)
  })
})

