import { v } from 'convex/values'
import { action } from './_generated/server'
import { requireUserId } from './authHelpers'
import { generateFengShui } from '../src/lib/ai/fengshui'
import type { DerivedSnapshot } from '../src/lib/zod-schemas/derived'
import { Room, FengShuiPromptInput, FengShuiInsights } from '../src/lib/zod-schemas/fengshui'
import { hashPromptInputs } from '../src/lib/fengshui/promptHash'
import {
  normalizeRooms,
  buildAreasKey,
  buildCacheKey,
  materializeCachedRecommendations,
  buildCacheTelemetryBase,
  createTelemetryEmitter,
} from '../src/lib/fengshui/cacheHelpers'
import { headingToDirection } from '../src/lib/fengshui/compass'
import { internal } from './_generated/api'
import { callGeminiJSON, logLLMPrompt, logLLMOutput, logLLMError, GeminiOverloadedError } from './llm'

const generationLog = new Map<string, number[]>()

// Align with product quota: block the sixth request within any rolling hour window.
const MAX_GENERATIONS_PER_HOUR = 5

type GenerateArgs = {
  areas: Room[]
  inputs?: unknown
  derivedSnapshot: DerivedSnapshot
  forceFresh?: boolean
}

type GenerateDeps = {
  requireUserId: () => Promise<string>
  getUserByClerkId: (clerkId: string) => Promise<any | null>
  ensureUserByClerkId: (clerkId: string) => Promise<any>
  listAreasWithRecos: (userId: string, areasKey: string) => Promise<any[]>
  listRecentGenerations: (userId: string, since: number) => Promise<number[]>
  ensureArea: (input: {
    userId: string
    area: Room
    direction: string
    label?: string
    areasKey: string
    timestamp: number
  }) => Promise<string>
  replaceRecommendations: (input: {
    userId: string
    areaId: string
    recommendations: Array<{
      action: string
      explainer: string
      element?: string
      priority: number
    }>
    generationTimestamp: number
    areasKey: string
  }) => Promise<void>
  now: () => number
  emitTelemetry: (name: string, data: Record<string, unknown>) => void
}

function createDefaultDeps(ctx: any): GenerateDeps {
  return {
    requireUserId: () => requireUserId(ctx),
    getUserByClerkId: async (clerkId: string) =>
      (await ctx.runQuery(internal.internalFengShui._getUserByClerkId, { clerkId })) as any,
    ensureUserByClerkId: async (clerkId: string) =>
      (await ctx.runMutation(internal.internalUsers.ensureUserByClerkId, { clerkId })) as any,
    listAreasWithRecos: async (userId: string, areasKey: string) =>
      (await ctx.runQuery(internal.internalFengShui._listAreasWithRecos, { userId, areasKey })) as any[],
    listRecentGenerations: async (userId: string, since: number) =>
      (await ctx.runQuery(internal.internalFengShui._listRecentGenerations, { userId, since })) as number[],
    ensureArea: async (input) =>
      (await ctx.runMutation(internal.internalFengShui._ensureArea, input)) as string,
    replaceRecommendations: async (input) => {
      await ctx.runMutation(internal.internalFengShui._replaceRecommendations, input)
    },
    now: () => Date.now(),
    emitTelemetry: (name, data) => console.log(`[telemetry] ${name}`, data),
  }
}

function parsePromptInput(raw: unknown): FengShuiPromptInput | null {
  if (raw == null) return null
  const parsed = FengShuiPromptInput.safeParse(raw)
  return parsed.success ? parsed.data : null
}

export async function executeGenerate(
  ctx: any,
  args: GenerateArgs,
  overrides: Partial<GenerateDeps> = {},
): Promise<any> {
  const deps: GenerateDeps = { ...createDefaultDeps(ctx), ...overrides }

  const clerkId = await deps.requireUserId()
  let user = await deps.getUserByClerkId(clerkId)
  if (!user) {
    user = await deps.ensureUserByClerkId(clerkId)
  }

  const uniqueAreas = normalizeRooms(args.areas as Room[])
  const areasKey = buildAreasKey(uniqueAreas)
  const parsedInput = parsePromptInput(args.inputs)
  const promptHash = parsedInput ? hashPromptInputs(parsedInput) : 'no-input'
  const plan = parsedInput?.plan ?? 'free'
  const hasPartner = Boolean(parsedInput?.partner)
  const roomMeta = new Map<Room, { direction: string; label?: string }>()
  if (parsedInput) {
    for (const room of parsedInput.rooms) {
      const direction = headingToDirection(room.heading)
      roomMeta.set(room.area, {
        direction,
        label: room.label ?? undefined,
      })
    }
  }
  const telemetryArgs = {
    promptHash,
    plan,
    hasPartner,
    forceFresh: Boolean(args.forceFresh),
    areas: uniqueAreas,
  }
  const cacheKey = buildCacheKey(uniqueAreas, promptHash)
  const candidateKeys = cacheKey === areasKey ? [cacheKey] : [cacheKey, areasKey]

  if (!args.forceFresh) {
    for (const key of candidateKeys) {
      const existingAreas = await deps.listAreasWithRecos(user._id, key)
      const cached = materializeCachedRecommendations(existingAreas, uniqueAreas)
      if (cached) {
        deps.emitTelemetry(
          'ai.fengshui.cache.hit',
          buildCacheTelemetryBase({
            ...telemetryArgs,
            areasKey: key,
            cacheMatch: key === cacheKey ? 'hash' : 'legacy',
          }),
        )
        return cached
      }
    }
  }

  const now = deps.now()
  const oneHourAgo = now - 60 * 60 * 1000
  const recent = await deps.listRecentGenerations(user._id, oneHourAgo)
  const recentUnique = recent.filter((ts) => ts >= oneHourAgo)

  const logKey = String(user._id)
  let history = generationLog.get(logKey) ?? []
  history = history.filter((ts) => ts >= oneHourAgo)

  if (recentUnique.length === 0 && history.length > 0) {
    history = []
  }

  const attemptCount = Math.max(recentUnique.length, history.length)
  if (attemptCount >= MAX_GENERATIONS_PER_HOUR) {
    generationLog.set(logKey, history)
    throw new Error(
      `Rate limit: Too many feng shui requests (max ${MAX_GENERATIONS_PER_HOUR} per hour), please try later`,
    )
  }

  generationLog.set(logKey, history)

  const llm = async (prompt: string) => {
    try {
      logLLMPrompt('FengShui', { areas: uniqueAreas.join(','), promptHash }, prompt)
      const out = await callGeminiJSON(prompt)
      logLLMOutput('FengShui', out)
      return out
    } catch (e) {
      logLLMError('FengShui', e)
      if (e instanceof GeminiOverloadedError) {
        throw new Error('Sage is handling many Feng Shui requests right now. Please try again in a minute.')
      }
      throw e
    }
  }

  const telemetry = createTelemetryEmitter(
    (name, data) => deps.emitTelemetry(name, data),
    buildCacheTelemetryBase({ ...telemetryArgs, areasKey: cacheKey }),
  )

  const sanitizedInputs =
    parsedInput ??
    (typeof args.inputs === 'object' && args.inputs !== null ? (args.inputs as Record<string, unknown>) : {})

  console.log('[ai.fengshui] prompt input', JSON.stringify({
    derivedSnapshot: args.derivedSnapshot,
    areas: uniqueAreas,
    inputs: sanitizedInputs,
  }, null, 2))

  const result = await generateFengShui({
    derivedSnapshot: args.derivedSnapshot,
    areas: uniqueAreas as typeof Room._type[],
    inputs: sanitizedInputs,
    llm,
    telemetry,
  })

  const validated = FengShuiInsights.safeParse(result)
  if (!validated.success) {
    const issues = validated.error.issues.map((issue) => issue.message).join('; ')
    throw new Error(`Feng Shui insights validation failed: ${issues}`)
  }
  const insights = validated.data
  console.log('[ai.fengshui] prompt output', JSON.stringify(insights, null, 2))

  const generationTimestamp = deps.now()
  for (const areaName of uniqueAreas) {
    const meta = roomMeta.get(areaName)
    const areaId = await deps.ensureArea({
      userId: user._id,
      area: areaName,
      direction: meta?.direction ?? 'unknown',
      label: meta?.label,
      areasKey: cacheKey,
      timestamp: generationTimestamp,
    })

    const recommendationsForArea = insights.recos
      .filter((reco): reco is typeof insights.recos[number] => reco.area === areaName)
      .map((reco) => ({
        action: reco.action,
        explainer: reco.rationale,
        element: reco.element ?? undefined,
        priority: reco.priority,
      }))

    await deps.replaceRecommendations({
      userId: user._id,
      areaId,
      recommendations: recommendationsForArea,
      generationTimestamp,
      areasKey: cacheKey,
    })
  }

  const updatedHistory = generationLog.get(logKey) ?? []
  updatedHistory.push(generationTimestamp)
  generationLog.set(logKey, updatedHistory)

  return insights
}

export const generate = action({
  args: {
    areas: v.array(
      v.union(
        v.literal('bedroom'),
        v.literal('entrance'),
        v.literal('study'),
        v.literal('living'),
        v.literal('workstation'),
        v.literal('kitchen'),
        v.literal('bathroom'),
        v.literal('dining'),
        v.literal('hallway'),
        v.literal('garden'),
        v.literal('office'),
      ),
    ),
    inputs: v.optional(v.any()),
    derivedSnapshot: v.any(),
    forceFresh: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<any> => {
    return await executeGenerate(ctx, args as GenerateArgs)
  },
})

// Internal helpers moved to convex/internalFengShui.ts to avoid circular type refs
