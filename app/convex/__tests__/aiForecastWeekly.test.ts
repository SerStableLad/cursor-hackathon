import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { executeGenerateWeekly } from '../aiForecast'
import { createCtx } from '../../src/__tests__/convex-harness'
import * as llm from '../llm'
import { hash } from '../utils'

const baseSnapshot = {
  pillars: {
    year: { stem: 'Jia', branch: 'Zi', hiddenStems: ['Jia'] },
    month: { stem: 'Yi', branch: 'Chou', hiddenStems: ['Yi'] },
    day: { stem: 'Bing', branch: 'Yin', hiddenStems: ['Bing'] },
  },
  dayMaster: 'Jia',
  elementScores: { wood: 40, fire: 25, earth: 15, metal: 10, water: 10 },
  imbalanceSummary: { dominant: ['wood'], lacking: ['metal'], comment: '' },
  nameAnalysis: {
    elementFromGrids: { wood: 2, fire: 1, earth: 1, metal: 1, water: 1 },
    tiange: 1,
    dige: 1,
    renge: 1,
    waige: 1,
    zongge: 1,
    auspicious: { tiange: true, dige: true, renge: true, waige: true, zongge: true },
  },
  accuracy: 'partial',
} as const

function makeLLMResponse(label: string) {
  const categories: Array<Record<string, unknown>> = [
    'health',
    'wealth',
    'career',
    'relationships',
    'personalGrowth',
  ].map((category, index) => ({
    category,
    summary: `${label} summary ${index}`,
    opportunities: [`${label} opportunity ${index}`],
    risks: [`${label} risk ${index}`],
    dos: [`${label} do ${index}`],
    donts: [`${label} dont ${index}`],
    events: [{ event: `${label} event ${index}`, chance: 60 }],
  }))
  return { categories }
}

describe('api.aiForecast.generateWeekly', () => {
  const originalModel = process.env.GEMINI_MODEL

  beforeEach(() => {
    vi.restoreAllMocks()
    process.env.GEMINI_MODEL = 'gemini-2.5-flash-weekly-test'
  })

  afterEach(() => {
    vi.restoreAllMocks()
    if (originalModel === undefined) {
      delete process.env.GEMINI_MODEL
    } else {
      process.env.GEMINI_MODEL = originalModel
    }
  })

  function createOverrides(ctx: any, clerkId: string) {
    return {
      requireUserId: async () => clerkId,
      ensureUser: async () => {
        const existing = await ctx.db.query('users').withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId)).unique()
        if (existing) return existing
        const id = await ctx.db.insert('users', { clerkId })
        const doc = await ctx.db.get(id)
        if (!doc) throw new Error('Expected user document after insert')
        return doc
      },
      getByWeekHash: async (_userId: string, weekHash: string) => {
        const rows = await ctx.db.query('forecasts').take(50)
        return rows.find((row: any) => row.weekHash === weekHash) ?? null
      },
      listByUser: async (userId: string) => {
        const rows = await ctx.db.query('forecasts').take(50)
        return rows.filter((row: any) => String(row.userId) === String(userId))
      },
      insertForecast: async (input: any) => {
        await ctx.db.insert('forecasts', {
          userId: input.userId,
          weekStart: input.weekStart,
          weekEnd: input.weekEnd,
          weekHash: input.weekHash,
          insights: input.insights,
          promptHash: input.promptHash,
          llmVersion: input.llmVersion,
          createdAt: input.now,
          updatedAt: input.now,
        })
      },
      updateForecast: async ({ id, insights, promptHash, llmVersion, now }: any) => {
        await ctx.db.patch(id, {
          insights,
          promptHash,
          llmVersion,
          updatedAt: now,
        })
      },
      emitTelemetry: vi.fn(),
    }
  }

  it('caches by weekHash and persists provenance metadata', async () => {
    const ctx = createCtx('clerk-weekly') as any
    const llmSpy = vi.spyOn(llm, 'callGeminiJSON').mockResolvedValue(makeLLMResponse('first'))
    const fixedNow = 1_706_000_000_000

    const overrides = createOverrides(ctx, 'clerk-weekly')

    const result = await executeGenerateWeekly(
      ctx,
      { weekStart: '2025-01-06', derivedSnapshot: baseSnapshot },
      { ...overrides, now: () => fixedNow },
    )

    expect(llmSpy).toHaveBeenCalledTimes(1)
    expect(result.categories).toHaveLength(5)

    const prompt = llmSpy.mock.calls[0]?.[0]
    expect(typeof prompt).toBe('string')
    if (typeof prompt !== 'string') {
      throw new Error('Expected prompt string from LLM call')
    }

    const stored = await ctx.db.query('forecasts').take(5)
    expect(stored).toHaveLength(1)
    const [doc] = stored as any[]
    expect(doc.weekStart).toBe('2025-01-06')
    expect(doc.weekEnd).toBe('2025-01-12')
    expect(doc.weekHash).toBe(hash('2025-01-06|2025-01-12'))
    expect(doc.promptHash).toBe(hash(prompt))
    expect(doc.llmVersion).toBe('gemini-2.5-flash-weekly-test')

    const cached = await executeGenerateWeekly(
      ctx,
      { weekStart: '2025-01-06', derivedSnapshot: baseSnapshot },
      { ...overrides, now: () => fixedNow + 5_000 },
    )

    expect(llmSpy).toHaveBeenCalledTimes(1)
    expect(cached).toEqual(result)
  })

  it('enforces a limit of five fresh generations per hour', async () => {
    const ctx = createCtx('clerk-weekly-limit') as any
    vi.spyOn(llm, 'callGeminiJSON').mockResolvedValue(makeLLMResponse('limit'))
    const overrides = createOverrides(ctx, 'clerk-weekly-limit')

    const base = Date.UTC(2025, 0, 6)
    const weeks = [
      '2025-01-06',
      '2025-01-13',
      '2025-01-20',
      '2025-01-27',
      '2025-02-03',
    ]

    for (let i = 0; i < weeks.length; i++) {
      const weekStart = weeks[i]
      if (!weekStart) continue
      await executeGenerateWeekly(
        ctx,
        { weekStart, derivedSnapshot: baseSnapshot, forceFresh: true },
        { ...overrides, now: () => base + i * 60_000 },
      )
    }

    await expect(
      executeGenerateWeekly(
        ctx,
        { weekStart: '2025-02-10', derivedSnapshot: baseSnapshot, forceFresh: true },
        { ...overrides, now: () => base + 5 * 60_000 },
      ),
    ).rejects.toThrowError(/Rate limit/i)
  })
})
