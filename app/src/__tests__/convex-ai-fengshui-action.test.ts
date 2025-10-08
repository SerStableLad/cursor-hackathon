import { describe, it, expect, vi, afterEach } from 'vitest'
import { createCtx } from './convex-harness'
import { executeGenerate } from '../../convex/aiFengShui'
import { FengShuiPromptInput } from '../lib/zod-schemas/fengshui'
import { hashPromptInputs } from '../lib/fengshui/promptHash'
import type { FengShuiPromptInput as PromptInput } from '../lib/zod-schemas/fengshui'
import * as aiModule from '../lib/ai/fengshui'
import { ensureArea as ensureAreaMutation, replaceRecommendations as replaceRecommendationsMutation } from '../../convex/internalFengShui'

type AnyCtx = Parameters<typeof executeGenerate>[0]

type GenerateArgs = Parameters<typeof executeGenerate>[1]

const baseSnapshot = {
  dayMaster: 'Jia',
  pillars: {},
  elementScores: {},
  imbalanceSummary: { dominant: [], lacking: [], comment: '' },
  nameAnalysis: { elementFromGrids: {} },
  accuracy: 'partial',
} as const

describe('convex aiFengShui.generate action', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function makeCtx(): AnyCtx {
    return createCtx('user-123') as any
  }

  function makeDeps(
    ctx: AnyCtx,
    overrides: { now?: () => number; telemetry?: (name: string, data: Record<string, unknown>) => void } = {},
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

    const listAreasWithRecos = async (userId: string, areasKey?: string) => {
      const areas = await ctx.db
        .query('fengshuiAreas')
        .withIndex('by_user', (q: any) => q.eq('userId', userId))
        .collect()
      const filtered = areasKey ? areas.filter((area: any) => area.areasKey === areasKey) : areas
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
        if (ts >= since) seen.add(ts)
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

  function makeFreeInput(overrides: Partial<PromptInput> = {}): PromptInput {
    return FengShuiPromptInput.parse({
      plan: 'free',
      rooms: [
        { area: 'bedroom', heading: 42 },
        { area: 'living', heading: 135 },
      ],
      focusAreas: ['career'],
      challenges: ['clutter'],
      notes: 'Prefers natural textures',
      ...overrides,
    })
  }

  it('reuses cache when areas and prompt hash match, and bypasses when forceFresh is true', async () => {
    const ctx = makeCtx()
    const telemetryEvents: Array<{ name: string; data?: Record<string, unknown> }> = []
    const deps = makeDeps(ctx, {
      telemetry: (name, data) => {
        telemetryEvents.push({ name, data })
      },
    })

    const outputs = [
      {
        recos: [
          { area: 'bedroom', action: 'Add warm lamp', rationale: 'Fire supports Wood', priority: 1, element: '🔥' },
          { area: 'living', action: 'Declutter shelves', rationale: 'Metal trims excess Wood', priority: 2, element: '🌬️' },
          { area: 'bedroom', action: 'Diffuse cedar oil', rationale: 'Wood soothes the space', priority: 3, element: '🪵' },
          { area: 'living', action: 'Hang soft textiles', rationale: 'Earth grounds Wood exuberance', priority: 4, element: '🌍' },
          { area: 'bedroom', action: 'Place a small water bowl', rationale: 'Water nourishes Wood creativity', priority: 5, element: '🌊' },
          { area: 'living', action: 'Display polished copper accents', rationale: 'Metal shapes the Wood qi paths', priority: 6, element: '🌬️' },
        ],
      },
      {
        recos: [
          { area: 'bedroom', action: 'Introduce blue accents', rationale: 'Water nourishes Wood', priority: 1, element: '🌊' },
          { area: 'living', action: 'Rotate plants weekly', rationale: 'Keep Wood energy balanced', priority: 2, element: '🪵' },
          { area: 'bedroom', action: 'Air bedding at sunrise', rationale: 'Metal clarity tempers Wood excess', priority: 3, element: '🌬️' },
          { area: 'living', action: 'Warm lantern light nightly', rationale: 'Fire invites shared joy', priority: 4, element: '🔥' },
          { area: 'bedroom', action: 'Ground rug under bed', rationale: 'Earth stabilizes qi for rest', priority: 5, element: '🌍' },
          { area: 'living', action: 'Add water feature by window', rationale: 'Water circulates prosperity', priority: 6, element: '🌊' },
        ],
      },
      {
        recos: [
          { area: 'bedroom', action: 'Diffuse cedar oil', rationale: 'Wood element scent centers focus', priority: 1, element: '🪵' },
          { area: 'living', action: 'Hang soft textiles', rationale: 'Earth brings grounding comfort', priority: 2, element: '🌍' },
          { area: 'bedroom', action: 'Install warm bedside lighting', rationale: 'Fire adds gentle vitality', priority: 3, element: '🔥' },
          { area: 'living', action: 'Introduce metal-framed mirror', rationale: 'Metal sharpens and directs qi', priority: 4, element: '🌬️' },
          { area: 'bedroom', action: 'Fresh eucalyptus bouquet', rationale: 'Wood fragrance refreshes yang', priority: 5, element: '🪵' },
          { area: 'living', action: 'Place bowl of still water', rationale: 'Water soothes overstimulated fire', priority: 6, element: '🌊' },
        ],
      },
    ]
    let callIndex = 0
    vi.spyOn(aiModule, 'generateFengShui').mockImplementation(async () => outputs[callIndex++] ?? outputs[outputs.length - 1])

    const inputA = makeFreeInput()
    const expectedHash = hashPromptInputs(inputA)
    const expectedAreasKey = ['bedroom', 'living'].sort().join('|')
    const expectedCacheKey = `${expectedAreasKey}#${expectedHash}`
    const inputB = makeFreeInput({ notes: 'Different intention note' })

    const baseArgs: GenerateArgs = {
      areas: ['bedroom', 'living'] as any,
      inputs: inputA,
      derivedSnapshot: baseSnapshot,
    }

    const first = await executeGenerate(ctx, baseArgs, deps)
    expect(first.recos[0].action).toBe('Add warm lamp')
    expect(aiModule.generateFengShui).toHaveBeenCalledTimes(1)

    const second = await executeGenerate(ctx, baseArgs, deps)
    expect(aiModule.generateFengShui).toHaveBeenCalledTimes(1)
    expect(second).toEqual(first)

    const cacheHits = telemetryEvents.filter((event) => event.name === 'ai.fengshui.cache.hit')
    expect(cacheHits).toHaveLength(1)
    expect(cacheHits[0]?.data).toMatchObject({
      promptHash: expectedHash,
      plan: 'free',
      premium: false,
      hasPartner: false,
      areasKey: expectedCacheKey,
      forceFresh: false,
      cacheMatch: 'hash',
    })

    const third = await executeGenerate(ctx, { ...baseArgs, inputs: inputB }, deps)
    expect(aiModule.generateFengShui).toHaveBeenCalledTimes(2)
    expect(third.recos[0].action).toBe('Introduce blue accents')

    const forced = await executeGenerate(ctx, { ...baseArgs, forceFresh: true }, deps)
    expect(aiModule.generateFengShui).toHaveBeenCalledTimes(3)
    expect(forced.recos[0].action).toBe('Diffuse cedar oil')

    const finalCacheHits = telemetryEvents.filter((event) => event.name === 'ai.fengshui.cache.hit')
    expect(finalCacheHits).toHaveLength(1)
  })

  it('enforces hourly rate limit after five fresh generations', async () => {
    const ctx = makeCtx()
    const input = makeFreeInput()

    let tick = 0
    const deps = makeDeps(ctx, { now: () => 1_710_000_000_000 + tick++ * 1000 })

    vi.spyOn(aiModule, 'generateFengShui').mockImplementation(async () => ({
      recos: [
        { area: 'bedroom', action: 'Open windows', rationale: 'Fresh qi', priority: 1, element: '🌬️' },
        { area: 'living', action: 'Add soft lamp', rationale: 'Warm light', priority: 2, element: '🔥' },
        { area: 'bedroom', action: 'Ground with clay planter', rationale: 'Earth steadies Wood', priority: 3, element: '🌍' },
        { area: 'living', action: 'Introduce jade plant', rationale: 'Wood keeps flow consistent', priority: 4, element: '🪵' },
        { area: 'bedroom', action: 'Blue accent throw', rationale: 'Water cools excess Fire', priority: 5, element: '🌊' },
        { area: 'living', action: 'Metal wind chime', rationale: 'Metal clarifies and contains qi', priority: 6, element: '🌬️' },
      ],
    }))

    const args: GenerateArgs = {
      areas: ['bedroom', 'living'] as any,
      inputs: input,
      derivedSnapshot: baseSnapshot,
      forceFresh: true,
    }

    for (let i = 0; i < 5; i += 1) {
      await executeGenerate(ctx, args, deps)
    }

    await expect(executeGenerate(ctx, args, deps)).rejects.toThrow(
      'Rate limit: Too many feng shui requests (max 5 per hour), please try later',
    )
    expect(aiModule.generateFengShui).toHaveBeenCalledTimes(5)
  })

  it('emits telemetry including prompt hash and partner metadata', async () => {
    const ctx = makeCtx()
    const premiumInput = FengShuiPromptInput.parse({
      plan: 'free',
      partner: {
        name: 'Li Wei',
        birthdate: '1991-09-12',
        birthTime: '08:30',
        gender: 'male',
        timezone: 'Asia/Hong_Kong',
      },
      rooms: [
        { area: 'bedroom', heading: 42 },
      ],
      focusAreas: ['relationships'],
      challenges: ['restless sleep'],
      notes: 'Inviting restful energy',
    })

    const expectedHash = hashPromptInputs(premiumInput)
    const expectedCacheKey = `bedroom#${expectedHash}`
    const emitted: Array<{ name: string; data?: Record<string, unknown> }> = []

    vi.spyOn(aiModule, 'generateFengShui').mockImplementation(async ({ telemetry }) => {
      telemetry?.event('ai.fengshui.success', { status: 'ok' })
      return {
        recos: [
          { area: 'bedroom', action: 'Soften lighting', rationale: 'Fire calms metal', priority: 1, element: '🔥' },
          { area: 'bedroom', action: 'Add warm rug', rationale: 'Earth supports metal', priority: 2, element: '🌍' },
          { area: 'bedroom', action: 'Place jade plant', rationale: 'Wood refreshes romance qi', priority: 3, element: '🪵' },
          { area: 'bedroom', action: 'Essential oil diffuser', rationale: 'Metal clarity with restrained scent', priority: 4, element: '🌬️' },
          { area: 'bedroom', action: 'Calming blue throw blanket', rationale: 'Water soothes excess Fire passion', priority: 5, element: '🌊' },
          { area: 'bedroom', action: 'Keep bedside clutter-free', rationale: 'Earth stability prepares rest', priority: 6, element: '🌍' },
        ],
      }
    })

    const deps = makeDeps(ctx, {
      telemetry: (name, data) => {
        emitted.push({ name, data })
      },
    })

    const args: GenerateArgs = {
      areas: ['bedroom'] as any,
      inputs: premiumInput,
      derivedSnapshot: baseSnapshot,
    }

    await executeGenerate(ctx, args, deps)

    const success = emitted.find((event) => event.name === 'ai.fengshui.success')
    expect(success).toBeDefined()
    expect(success?.data).toMatchObject({
      promptHash: expectedHash,
      plan: 'free',
      premium: false,
      hasPartner: true,
      areasKey: expectedCacheKey,
      forceFresh: false,
      areas: ['bedroom'],
    })
  })
})
