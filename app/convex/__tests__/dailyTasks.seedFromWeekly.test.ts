import { describe, it, expect } from 'vitest'
import { createCtx } from '../../src/__tests__/convex-harness'
import { executeSeedFromWeekly } from '../daily'
import { hash } from '../utils'

const derivedSnapshot = {
  pillars: {
    year: { stem: 'Jia', branch: 'Zi', hiddenStems: ['Jia'] },
    month: { stem: 'Yi', branch: 'Chou', hiddenStems: ['Yi'] },
    day: { stem: 'Bing', branch: 'Yin', hiddenStems: ['Bing'] },
  },
  dayMaster: 'Jia',
  elementScores: { wood: 45, fire: 25, earth: 15, metal: 8, water: 7 },
  imbalanceSummary: { dominant: ['wood'], lacking: ['metal', 'water'], comment: '' },
  nameAnalysis: {
    elementFromGrids: { wood: 2, fire: 1, earth: 1, metal: 1, water: 1 },
    tiange: 1,
    dige: 1,
    renge: 1,
    waige: 1,
    zongge: 1,
    auspicious: {
      tiange: true,
      dige: true,
      renge: true,
      waige: true,
      zongge: true,
    },
  },
  accuracy: 'partial',
} as const

const weeklyInsights = {
  categories: ['health', 'wealth', 'career', 'relationships', 'personalGrowth'].map((category, index) => ({
    category,
    summary: `Summary for ${category} ${index}`,
    opportunities: [`Opportunity ${index}`],
    risks: [`Risk ${index}`],
    dos: [`Do ${index}`],
    donts: [`Dont ${index}`],
    events: [
      {
        event: `Event ${index}`,
        chance: 60,
      },
    ],
  })),
}

function humanizeCategory(category: string): string {
  return String(category)
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/^[a-z]/, (ch) => ch.toUpperCase())
    .trim()
}

function buildTaskTextForTest(category: (typeof weeklyInsights.categories)[number], index: number): string {
  const label = humanizeCategory(category.category)
  const primary = (category.dos?.[0] ?? category.opportunities?.[0] ?? '').trim()
  if (primary.length > 0) {
    return `${label}: ${primary}`
  }
  const summary = (category.summary ?? '').trim()
  if (summary.length > 0) {
    return `${label}: ${summary}`
  }
  return `${label}: Integrate weekly focus ${index + 1}`
}

describe('dailyTasks.seedFromWeekly', () => {
  it('persists tasks with provenance, deterministic ordering, and no duplicate seeding', async () => {
    const ctx = createCtx('clerk-daily-seed') as any
    const args = {
      taskDate: '2025-01-06',
      weekStart: '2025-01-06',
      weeklyInsights,
      derivedSnapshot,
      snapshotHash: 'snap-v1',
    }

    await executeSeedFromWeekly(ctx, args)

    const stored = (await ctx.db.query('dailyTasks').take(20)) as any[]
    expect(stored).toHaveLength(5)

    const expectedWeekHash = hash('2025-01-06|2025-01-12')
    for (const task of stored) {
      expect(task.weekHash).toBe(expectedWeekHash)
      expect(Array.isArray(task.provenance?.bazi)).toBe(true)
      expect(Array.isArray(task.provenance?.ziwei)).toBe(true)
      expect(task.provenance.bazi.length).toBeGreaterThanOrEqual(0)
      expect(task.provenance.ziwei.length).toBeGreaterThan(0)
    }

    const expectedOrder = weeklyInsights.categories
      .map((cat, index) => ({
        taskText: buildTaskTextForTest(cat, index),
        key: Number.parseInt(hash(`${expectedWeekHash}|${cat.category}|${index}|${buildTaskTextForTest(cat, index)}`), 10) || 0,
      }))
      .sort((a, b) => a.key - b.key)
      .map((entry) => entry.taskText)

    const actualOrder = stored
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((task) => task.taskText)

    expect(actualOrder).toEqual(expectedOrder)

    await executeSeedFromWeekly(ctx, args)
    const afterRepeat = (await ctx.db.query('dailyTasks').take(20)) as any[]
    expect(afterRepeat).toHaveLength(5)

    await executeSeedFromWeekly(ctx, { ...args, snapshotHash: 'snap-v2', force: true })
    const afterForce = (await ctx.db.query('dailyTasks').take(20)) as any[]
    expect(afterForce).toHaveLength(5)
    expect(afterForce.every((task) => task.snapshotHash === 'snap-v2' || task.snapshotHash === null)).toBe(true)

    const forcedOrder = afterForce
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((task) => task.taskText)
    expect(forcedOrder).toEqual(expectedOrder)
  })
})
