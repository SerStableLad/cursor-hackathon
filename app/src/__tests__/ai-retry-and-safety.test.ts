import { describe, it, expect, vi } from 'vitest'
import { generateForecast } from '../lib/ai/forecast'
import { generateFengShui } from '../lib/ai/fengshui'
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

describe('AI retries and safety', () => {
  it('retries once on invalid JSON and succeeds', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    let calls = 0
    const llm = async () => {
      calls++
      if (calls === 1) return { categories: [{ category: 'health' }] } // invalid shape
      return {
        categories: [
          { category: 'health', summary: 'Ok', opportunities: ['Walk'], risks: [], dos: ['Sleep'], donts: [] },
          { category: 'wealth', summary: 'Ok', opportunities: ['Save'], risks: [], dos: ['Budget'], donts: [] },
          { category: 'career', summary: 'Ok', opportunities: ['Focus'], risks: [], dos: ['Prioritize'], donts: [] },
          { category: 'relationships', summary: 'Ok', opportunities: ['Call a friend'], risks: [], dos: ['Listen'], donts: [] },
          { category: 'personalGrowth', summary: 'Ok', opportunities: ['Journal'], risks: [], dos: ['Read'], donts: [] },
        ],
      }
    }
    const res = await generateForecast({ derivedSnapshot: sampleSnapshot, type: 'weekly', period: '2025-W36', llm })
    expect(res.categories.length).toBe(5)
    warn.mockRestore()
  })

  it('applies safety filter to remove banned content', async () => {
    const llmFeng = async () => ({
      recos: [
        { area: 'bedroom', action: 'This is not medical advice', rationale: 'medical treatment', priority: 1 },
        { area: 'living', action: 'Open windows', rationale: 'Fresh air', priority: 2 },
        { area: 'study', action: 'Invest in stocks', rationale: 'financial advice', priority: 3 },
        { area: 'entrance', action: 'Declutter', rationale: 'Smoother flow', priority: 4 },
        { area: 'workstation', action: 'Warm light', rationale: 'Comfort', priority: 5 },
        { area: 'bedroom', action: 'Move mirror', rationale: 'Calmer sleep', priority: 6 },
      ],
    })
    const out = await generateFengShui({ derivedSnapshot: sampleSnapshot, areas: ['bedroom','living','study'], llm: llmFeng })
    // unsafe advice removed -> still within 6-10 might reduce length
    expect(out.recos.every(r => !/medical|financial advice/i.test(r.action + ' ' + r.rationale))).toBe(true)
  })
})
