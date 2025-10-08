import { describe, it, expect } from 'vitest'
import { generate } from '../lib/rules/daily'
import { ForecastInsights } from '../lib/zod-schemas/forecast'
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

  it('maps daily insights dos into actionable tasks', () => {
    const sampleInsights = ForecastInsights.parse({
      categories: [
        {
          category: 'health',
          summary: 'Ground and soothe your body before stress accumulates.',
          opportunities: ['Schedule a soothing stretch break after lunch.'],
          risks: [],
          dos: ['Sip warm ginger water mid-morning.'],
          donts: [],
          events: [],
        },
        {
          category: 'wealth',
          summary: 'Bring attention to small financial habits.',
          opportunities: ['Review one subscription for relevance.'],
          risks: [],
          dos: ['Log today’s expenses in your tracker.'],
          donts: [],
          events: [],
        },
        {
          category: 'career',
          summary: 'Visibility grows when communication is crisp.',
          opportunities: ['Share a quick update on a project today.'],
          risks: [],
          dos: ['Draft a two-sentence progress note for your team.'],
          donts: [],
          events: [],
        },
        {
          category: 'relationships',
          summary: 'Gentle check-ins keep bonds strong.',
          opportunities: ['Plan a relaxed evening chat.'],
          risks: [],
          dos: ['Send a thoughtful message to someone you miss.'],
          donts: [],
          events: [],
        },
        {
          category: 'personalGrowth',
          summary: 'Micro reflections rebuild clarity.',
          opportunities: ['Note one insight from today’s work.'],
          risks: [],
          dos: ['Jot three lines about what felt aligned today.'],
          donts: [],
          events: [],
        },
      ],
    })

    const out = generate({
      derivedSnapshot: sampleSnapshot as any,
      weekTag: '2025-W36',
      dailyInsights: sampleInsights,
    })

    expect(out.tasks).toHaveLength(5)
    expect(out.tasks[0].text).toBe('Sip warm ginger water mid-morning')
    expect(out.tasks[0].elementEmoji).toBe('🌊')
  })

  it('includes bite-size forecast guidance when provided', () => {
    const bites = [
      { label: 'Career', statement: 'This week your visibility grows when you share unfinished thinking openly.' },
      { label: 'Relationships', statement: 'Stay open to a heartfelt conversation that clarifies where you stand.' },
    ]

    const out = generate({
      derivedSnapshot: sampleSnapshot as any,
      weekTag: '2025-W36',
      dailyBites: bites,
    })

    expect(out.tasks.length).toBeGreaterThanOrEqual(3)
    expect(out.tasks[0].text).toBe('Block 12 minutes to rehearse a concise status update aloud, then polish and schedule it.')
    expect(out.tasks[0].benefit).toContain('Fire energy')
    expect(out.tasks[0].benefit).toContain('visibility grows')
  })
})
