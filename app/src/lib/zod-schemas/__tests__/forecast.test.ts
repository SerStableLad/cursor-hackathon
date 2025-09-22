import { describe, it, expect } from 'vitest'
import { ForecastInsights, validateForecastInsights } from '../forecast'

const valid = {
  categories: [
    { category: 'health', summary: 'Stable health.', opportunities: ['Start morning walks'], risks: [], dos: ['Sleep 7–8h'], donts: [] },
    { category: 'wealth', summary: 'Steady gains.', opportunities: ['Automate savings'], risks: ['Overspending'], dos: ['Review budget'], donts: ['Speculative bets'] },
    { category: 'career', summary: 'Momentum builds.', opportunities: ['Pitch initiative'], risks: [], dos: ['Focus deep work'], donts: [] },
    { category: 'relationships', summary: 'Warmth rises.', opportunities: ['Plan dinner'], risks: ['Misunderstandings'], dos: ['Listen actively'], donts: ['Interrupt'] },
    { category: 'personalGrowth', summary: 'Clarity ahead.', opportunities: ['Journal'], risks: [], dos: ['Read 20m/day'], donts: [] },
  ],
}

describe('ForecastInsights schema', () => {
  it('accepts a valid insights object', () => {
    const res = ForecastInsights.safeParse(valid)
    expect(res.success).toBe(true)
  })

  it('requires exactly five unique categories', () => {
    const bad = { categories: valid.categories.slice(0, 4) }
    const res1 = ForecastInsights.safeParse(bad)
    expect(res1.success).toBe(false)

    const dup = { categories: [...valid.categories.slice(0, 4), valid.categories[0]] }
    const res2 = validateForecastInsights(dup)
    expect(res2.ok).toBe(false)
    // Helpful error message mentions duplicate
    if (!res2.ok) expect(res2.errors.join('\n')).toMatch(/duplicate category/i)
  })

  it('produces helpful error messages with paths', () => {
    const broken = {
      categories: [
        { category: 'health', summary: '', opportunities: [], risks: [], dos: [], donts: [] },
        ...valid.categories.slice(1),
      ],
    }
    const res = validateForecastInsights(broken)
    expect(res.ok).toBe(false)
    if (!res.ok) {
      const text = res.errors.join('\n')
      expect(text).toMatch(/categories\.0\.summary/) // path
      // Match default Zod message wording for empty string and arrays
      expect(text).toMatch(/must contain at least 1 character\(s\)/i)
      expect(text).toMatch(/Array must contain at least 1 element\(s\)/i)
    }
  })
})
