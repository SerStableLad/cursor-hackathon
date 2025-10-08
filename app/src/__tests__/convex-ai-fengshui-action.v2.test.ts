import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { createCtx } from './convex-harness'
import { FengShuiPromptInput } from '../lib/zod-schemas/fengshui'
import { hashPromptInputs } from '../lib/fengshui/promptHash'
import { ensureArea as ensureAreaMutation, replaceRecommendations as replaceRecommendationsMutation } from '../../convex/internalFengShui'

type ActionModule = typeof import('../../convex/aiFengShui')
type ExecuteGenerate = ActionModule['executeGenerate']

type AnyCtx = Parameters<ExecuteGenerate>[0]

type GenerateArgs = Parameters<ExecuteGenerate>[1]

const baseSnapshot = {
  dayMaster: 'Jia',
  pillars: {},
  elementScores: {},
  imbalanceSummary: { dominant: [], lacking: [], comment: '' },
  nameAnalysis: { elementFromGrids: {} },
  accuracy: 'partial',
} as const

describe('convex aiFengShui.generate action v2', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function makeCtx(userId = 'user-123'): AnyCtx {
    return createCtx(userId) as any
  }

  function makeDeps(
    ctx: AnyCtx,
    overrides: {
      now?: () => number
      telemetry?: (name: string, data: Record<string, unknown>) => void
    } = {},
  ) {
    const getUserByClerkId = async (clerkId: string) => {
      return await ctx.db
        .query('users')
        .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
        .unique()
    }

    const ensureUserByClerkId = async (clerkId: string) => {
      const existing = await getUserByClerkId(clerkId)
      if (existing) return existing
      const id = await ctx.db.insert('users', { clerkId })
      const doc = await ctx.db.get(id)
      if (!doc) throw new Error('Failed to insert user')
      return doc
    }

    const listAreasWithRecos = async (userId: string, areasKey: string) => {
      const areas = await ctx.db
        .query('fengshuiAreas')
        .withIndex('by_user', (q: any) => q.eq('userId', userId))
        .collect()
      const filtered = areas.filter((row: any) => row.areasKey === areasKey)
      const enriched: any[] = []
      for (const area of filtered) {
        const recos = await ctx.db
          .query('fengshuiRecommendations')
          .withIndex('by_area', (q: any) => q.eq('areaId', area._id))
          .collect()
        enriched.push({ ...area, recos })
      }
      return enriched
    }

    const listRecentGenerations = async (userId: string, since: number) => {
      const rows = await ctx.db
        .query('fengshuiRecommendations')
        .withIndex('by_user', (q: any) => q.eq('userId', userId))
        .collect()
      const seen = new Set<number>()
      for (const row of rows) {
        const ts = row.createdAt ?? 0
        if (ts >= since) {
          seen.add(ts)
        }
      }
      return Array.from(seen).sort((a, b) => b - a)
    }

    return {
      requireUserId: async () => (await ctx.auth.getUserIdentity())!.subject,
      getUserByClerkId,
      ensureUserByClerkId,
      listAreasWithRecos,
      listRecentGenerations,
      ensureArea: (input: any) => ensureAreaMutation(ctx as any, input),
      replaceRecommendations: (input: any) => replaceRecommendationsMutation(ctx as any, input),
      now: overrides.now ?? (() => Date.now()),
      emitTelemetry: overrides.telemetry ?? (() => {}),
    }
  }

  function makePromptInput(overrides: Partial<FengShuiPromptInput> = {}) {
    return FengShuiPromptInput.parse({
      plan: 'free',
      partner: {
        name: 'Li Wei',
        birthdate: '1991-09-12',
        birthTime: '08:30',
        gender: 'male',
        timezone: 'Asia/Hong_Kong',
      },
      rooms: [
        { area: 'entrance', heading: 12 },
        { area: 'bedroom', heading: 42 },
        { area: 'kitchen', heading: 180 },
        { area: 'study', heading: 275 },
      ],
      focusAreas: ['relationships'],
      challenges: ['rest'],
      notes: 'Inviting restful energy',
      ...overrides,
    })
  }

  it('rejects invalid llm output via schema validation before persisting', async () => {
    const ctx = makeCtx('user-red')
    const deps = makeDeps(ctx)

    const aiModule = await import('../lib/ai/fengshui')
    const { executeGenerate } = await import('../../convex/aiFengShui')

    vi.spyOn(aiModule, 'generateFengShui').mockResolvedValue({
      recos: [
        { area: 'entrance', action: '', rationale: 'Missing action text', priority: 1, element: '🔥' },
      ],
    })

    const args: GenerateArgs = {
      areas: ['entrance', 'bedroom', 'kitchen', 'study'] as any,
      inputs: makePromptInput(),
      derivedSnapshot: baseSnapshot,
    }

    await expect(executeGenerate(ctx, args, deps)).rejects.toThrow(/Feng Shui insights validation failed/i)

    const stored = await ctx.db
      .query('fengshuiRecommendations')
      .take(50)
    expect(stored).toHaveLength(0)
  })

  it('caches by prompt hash and areas, emitting telemetry with promptHash + hasPartner', async () => {
    const ctx = makeCtx('user-green')
    const emitted: Array<{ name: string; data: Record<string, unknown> }> = []
    const deps = makeDeps(ctx, {
      telemetry: (name, data) => {
        emitted.push({ name, data })
      },
    })

    const aiModule = await import('../lib/ai/fengshui')
    const { executeGenerate } = await import('../../convex/aiFengShui')

    const outputs = [
      {
        recos: [
          { area: 'entrance', action: 'Add warm lanterns', rationale: 'Fire welcomes Metal support.', priority: 1, element: '🔥' },
          { area: 'bedroom', action: 'Incorporate jade plant', rationale: 'Wood nourishes qi.', priority: 2, element: '🪵' },
          { area: 'kitchen', action: 'Display copper utensils', rationale: 'Metal tempers Wood.', priority: 3, element: '🌬️' },
          { area: 'study', action: 'Diffuse cedar oil', rationale: 'Wood scent sharpens focus.', priority: 4, element: '🪵' },
          { area: 'entrance', action: 'Earth-toned rug', rationale: 'Earth grounds incoming qi.', priority: 5, element: '🌍' },
          { area: 'kitchen', action: 'Blue backsplash accent', rationale: 'Water fortifies Wood.', priority: 6, element: '🌊' },
        ],
      },
      {
        recos: [
          { area: 'entrance', action: 'Swap to soft lighting', rationale: 'Fire balances Metal.', priority: 1, element: '🔥' },
          { area: 'bedroom', action: 'Add textured linens', rationale: 'Earth calms Wood excess.', priority: 2, element: '🌍' },
          { area: 'kitchen', action: 'Introduce basil plant', rationale: 'Wood lifts damp qi.', priority: 3, element: '🪵' },
          { area: 'study', action: 'Polish brass lamp', rationale: 'Metal clarifies focus.', priority: 4, element: '🌬️' },
          { area: 'entrance', action: 'Water feature bowl', rationale: 'Water feeds Wood creativity.', priority: 5, element: '🌊' },
          { area: 'kitchen', action: 'Clay storage jars', rationale: 'Earth steadies Fire.', priority: 6, element: '🌍' },
        ],
      },
    ]

    let callIndex = 0
    vi.spyOn(aiModule, 'generateFengShui').mockImplementation(async () => outputs[callIndex++] ?? outputs[outputs.length - 1])

    const input = makePromptInput()
    const args: GenerateArgs = {
      areas: ['entrance', 'bedroom', 'kitchen', 'study'] as any,
      inputs: input,
      derivedSnapshot: baseSnapshot,
    }

    const first = await executeGenerate(ctx, args, deps)
    expect(first.recos).toHaveLength(6)
    expect(aiModule.generateFengShui).toHaveBeenCalledTimes(1)

    const second = await executeGenerate(ctx, args, deps)
    expect(aiModule.generateFengShui).toHaveBeenCalledTimes(1)
    expect(second).toEqual(first)

    const hash = hashPromptInputs(input)
    const cacheEvent = emitted.find((event) => event.name === 'ai.fengshui.cache.hit')
    expect(cacheEvent).toBeDefined()
    expect(cacheEvent?.data).toMatchObject({
      promptHash: hash,
      hasPartner: true,
    })
  })

  it('enforces the five-per-hour rate limit even with repeated areas', async () => {
    const ctx = makeCtx('user-blue')
    const input = makePromptInput()

    let tick = 0
    const deps = makeDeps(ctx, {
      now: () => 1_710_000_000_000 + tick++ * 1000,
    })

    const aiModule = await import('../lib/ai/fengshui')
    const { executeGenerate } = await import('../../convex/aiFengShui')

    vi.spyOn(aiModule, 'generateFengShui').mockResolvedValue({
      recos: [
        { area: 'entrance', action: 'Open doorway', rationale: 'Fresh qi', priority: 1, element: '🔥' },
        { area: 'bedroom', action: 'Add lavender sachet', rationale: 'Wood calms mind', priority: 2, element: '🪵' },
        { area: 'kitchen', action: 'Introduce blue accent', rationale: 'Water tempers heat', priority: 3, element: '🌊' },
        { area: 'study', action: 'Polish metal lamp', rationale: 'Metal clarifies focus', priority: 4, element: '🌬️' },
        { area: 'entrance', action: 'Clay mat', rationale: 'Earth stabilizes entry', priority: 5, element: '🌍' },
        { area: 'kitchen', action: 'Herb garden', rationale: 'Wood keeps qi flowing', priority: 6, element: '🪵' },
      ],
    })

    const args: GenerateArgs = {
      areas: ['entrance', 'bedroom', 'kitchen', 'study'] as any,
      inputs: input,
      derivedSnapshot: baseSnapshot,
      forceFresh: true,
    }

    for (let i = 0; i < 5; i += 1) {
      await executeGenerate(ctx, args, deps)
    }

    await expect(executeGenerate(ctx, args, deps)).rejects.toThrow(/Too many feng shui requests/)
    expect(aiModule.generateFengShui).toHaveBeenCalledTimes(5)
  })
})
