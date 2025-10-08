import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { createCtx } from './convex-harness'
import { FengShuiPromptInput } from '../lib/zod-schemas/fengshui'
import { computeLatestRecommendations } from '../../convex/fengshui'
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

describe('api.fengshui.listLatest v2', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function makeCtx(userId = 'user-list-v2'): AnyCtx {
    return createCtx(userId) as any
  }

  function makeDeps(
    ctx: AnyCtx,
    overrides: {
      now?: () => number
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
      emitTelemetry: () => {},
    }
  }

  function makePromptInput(overrides: Partial<FengShuiPromptInput> = {}) {
    return FengShuiPromptInput.parse({
      plan: 'free',
      rooms: [
        { area: 'entrance', heading: 12 },
        { area: 'bedroom', heading: 42 },
        { area: 'kitchen', heading: 180 },
        { area: 'study', heading: 275 },
      ],
      focusAreas: ['clarity'],
      challenges: ['clutter'],
      notes: 'Rebalance the main rooms',
      ...overrides,
    })
  }

  it('returns newest grouped areas with captured directions and ascending priority ordering', async () => {
    const ctx = makeCtx()
    const deps = makeDeps(ctx)
    const { executeGenerate } = await import('../../convex/aiFengShui')
    const aiModule = await import('../lib/ai/fengshui')

    const llmOutput = {
      recos: [
        {
          area: 'entrance',
          action: 'Layer warm lantern lighting',
          rationale: 'Fire draws auspicious qi at the threshold.',
          priority: 4,
          element: '🔥',
        },
        {
          area: 'bedroom',
          action: 'Diffuse cedar oil before rest',
          rationale: 'Wood calms anxious late metal qi.',
          priority: 3,
          element: '🪵',
        },
        {
          area: 'kitchen',
          action: 'Introduce deep blue backsplash tiles',
          rationale: 'Water tempers excessive kitchen fire.',
          priority: 8,
          element: '🌊',
        },
        {
          area: 'study',
          action: 'Polish the brass desk lamp',
          rationale: 'Metal sharpens the focus of the mind.',
          priority: 7,
          element: '🌬️',
        },
        {
          area: 'entrance',
          action: 'Anchor a clay entryway rug',
          rationale: 'Earth grounds fast-moving visitors.',
          priority: 1,
          element: '🌍',
        },
        {
          area: 'bedroom',
          action: 'Hang crimson silk drapery',
          rationale: 'Fire enlivens romance but stays contained.',
          priority: 6,
          element: '🔥',
        },
        {
          area: 'kitchen',
          action: 'Display hammered copper utensils',
          rationale: 'Metal introduces structure to the workspace.',
          priority: 5,
          element: '🌬️',
        },
        {
          area: 'study',
          action: 'Add a thriving jade plant beside the monitor',
          rationale: 'Wood keeps flow steady through long sessions.',
          priority: 2,
          element: '🪵',
        },
      ],
    }

    vi.spyOn(aiModule, 'generateFengShui').mockResolvedValue(llmOutput)

    const promptInput = makePromptInput()
    const args: GenerateArgs = {
      areas: ['entrance', 'bedroom', 'kitchen', 'study'] as any,
      inputs: promptInput,
      derivedSnapshot: baseSnapshot,
    }

    await executeGenerate(ctx, args, deps)

    const result = (await computeLatestRecommendations(ctx, { limit: 1 })) as any[]
    expect(result).toHaveLength(1)

    const latest = result[0]
    expect(latest.areasKey?.startsWith('bedroom|entrance|kitchen|study')).toBe(true)
    expect(latest.recos.map((r: any) => r.priority)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])

    const directionByArea = new Map(latest.areas.map((area: any) => [area.area, area.direction]))
    expect(directionByArea.get('entrance')).toBe('north')
    expect(directionByArea.get('bedroom')).toBe('northEast')
    expect(directionByArea.get('kitchen')).toBe('south')
    expect(directionByArea.get('study')).toBe('west')

    const prioritiesByArea = new Map(
      latest.areas.map((area: any) => [area.area, area.recos.map((reco: any) => reco.priority)]),
    )
    expect(prioritiesByArea.get('entrance')).toEqual([1, 4])
    expect(prioritiesByArea.get('bedroom')).toEqual([3, 6])
    expect(prioritiesByArea.get('kitchen')).toEqual([5, 8])
    expect(prioritiesByArea.get('study')).toEqual([2, 7])
  })
})
