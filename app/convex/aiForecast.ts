import { v } from 'convex/values'
import { action, query, type ActionCtx } from './_generated/server'
import { internal } from './_generated/api'
import { requireUserId } from './authHelpers'
import { callGeminiJSON, logLLMError, logLLMOutput, logLLMPrompt, GeminiOverloadedError, getGeminiModel } from './llm'
import { createTelemetryEmitter, hash, normalizeDate } from './utils'
import { getWeekTag } from '../src/lib/dateTags'
import { generateForecast } from '../src/lib/ai/forecast'
import type { DerivedSnapshot } from '../src/lib/zod-schemas/derived'
import type { ZiWeiTimelineEntryData } from '../src/lib/zod-schemas/ziwei'
import type { Telemetry } from '../src/lib/ai/telemetry'

type GenerateWeeklyArgs = {
  weekStart: string
  derivedSnapshot: DerivedSnapshot | null
  ziweiFocus?: ZiWeiTimelineEntryData | null
  forceFresh?: boolean
}

const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_MS = 7 * DAY_MS

type WeekRange = {
  weekStart: string
  weekEnd: string
  weekTag: string
}

function computeWeekRange(weekStart: string): WeekRange {
  const start = new Date(`${weekStart}T00:00:00.000Z`)
  if (Number.isNaN(start.getTime())) {
    throw new Error(`Invalid weekStart: ${weekStart}`)
  }
  const end = new Date(start.getTime() + 6 * DAY_MS)
  return {
    weekStart: normalizeDate(start),
    weekEnd: normalizeDate(end),
    weekTag: getWeekTag(start),
  }
}

type GenerateWeeklyDeps = {
  requireUserId: () => Promise<string>
  ensureUser: (clerkId: string) => Promise<any>
  getByWeekHash: (userId: string, weekHash: string) => Promise<any | null>
  listByUser: (userId: string) => Promise<any[]>
  insertForecast: (input: {
    userId: string
    weekStart: string
    weekEnd: string
    weekHash: string
    insights: unknown
    promptHash?: string
    llmVersion?: string
    now: number
  }) => Promise<void>
  updateForecast: (input: {
    id: string
    insights: unknown
    promptHash?: string
    llmVersion?: string
    now: number
  }) => Promise<void>
  backfillForecastTimestamp: (input: { id: string; now: number }) => Promise<void>
  now: () => number
  emitTelemetry: (name: string, data: Record<string, unknown>) => void
}

function createDeps(ctx: ActionCtx): GenerateWeeklyDeps {
  return {
    requireUserId: () => requireUserId(ctx),
    ensureUser: async (clerkId: string) =>
      (await ctx.runMutation(internal.internalUsers.ensureUserByClerkId, { clerkId })) as any,
    getByWeekHash: async (userId: string, weekHash: string) =>
      (await ctx.runQuery(internal.internalForecast._getWeeklyByHash, { userId: userId as any, weekHash })) as any,
    listByUser: async (userId: string) =>
      (await ctx.runQuery(internal.internalForecast._listWeeklyByUser, { userId: userId as any })) as any[],
    insertForecast: async (input) => {
      await ctx.runMutation(internal.internalForecast._insertWeeklyForecast, {
        ...input,
        userId: input.userId as any,
      } as any)
    },
    updateForecast: async (input) => {
      await ctx.runMutation(internal.internalForecast._updateWeeklyForecast, {
        ...input,
        id: input.id as any,
      } as any)
    },
    backfillForecastTimestamp: async (input) => {
      await ctx.runMutation(internal.internalForecast._backfillForecastUpdatedAt, {
        id: input.id as any,
        now: input.now,
      } as any)
    },
    now: () => Date.now(),
    emitTelemetry: (name, data) => {
      console.log(`[telemetry] ${name}`, data)
    },
  }
}

export async function executeGenerateWeekly(
  ctx: ActionCtx,
  args: GenerateWeeklyArgs,
  overrides: Partial<GenerateWeeklyDeps> = {},
) {
  if (!args.derivedSnapshot) {
    throw new Error('Derived snapshot is required for weekly forecast generation')
  }

  const deps = { ...createDeps(ctx), ...overrides } as GenerateWeeklyDeps
  const clerkId = await deps.requireUserId()
  const user = await deps.ensureUser(clerkId)
  const userId = user._id as string
  const range = computeWeekRange(args.weekStart)
  const weekHash = hash(`${range.weekStart}|${range.weekEnd}`)

  const telemetry = createTelemetryEmitter(deps.emitTelemetry, {
    scope: 'ai.forecast.weekly',
    userId: String(userId),
    weekStart: range.weekStart,
    weekEnd: range.weekEnd,
    weekHash,
    forceFresh: Boolean(args.forceFresh),
  })

  const recoverMissingUpdatedAt = async <T>(
    operation: () => Promise<T>,
    attempts = 0,
  ): Promise<T> => {
    try {
      return await operation()
    } catch (err) {
      if (attempts >= 5) throw err
      const message = err instanceof Error ? err.message : ''
      if (!message.includes('missing the required field `updatedAt`')) {
        throw err
      }
      const match = message.match(/Document with ID "([^"]+)"/)
      if (!match?.[1]) {
        throw err
      }
      const docId = match[1]
      await deps.backfillForecastTimestamp({ id: docId, now: deps.now() })
      return await recoverMissingUpdatedAt(operation, attempts + 1)
    }
  }

  let cached = await recoverMissingUpdatedAt(() => deps.getByWeekHash(userId, weekHash))
  if (cached && (cached.updatedAt === undefined || cached.updatedAt === null)) {
    const backfillTs = typeof cached.createdAt === 'number' ? cached.createdAt : deps.now()
    await deps.updateForecast({
      id: cached._id,
      insights: cached.insights,
      promptHash: cached.promptHash,
      llmVersion: cached.llmVersion,
      now: backfillTs,
    })
    cached = {
      ...cached,
      updatedAt: backfillTs,
    }
  }
  if (cached && !args.forceFresh) {
    telemetry.event('ai.forecast.weekly.cache.hit', {
      createdAt: cached.createdAt ?? null,
      updatedAt: cached.updatedAt ?? null,
    })
    return cached.insights
  }

  telemetry.event('ai.forecast.weekly.cache.miss', {
    reason: cached ? 'force_fresh' : 'missing',
    updatedAt: cached?.updatedAt ?? null,
  })

  const now = deps.now()
  const hourAgo = now - 60 * 60 * 1000
  const userForecasts = await recoverMissingUpdatedAt(() => deps.listByUser(userId))
  const recent = userForecasts.filter((row: any) => {
    const ts = typeof row.updatedAt === 'number' ? row.updatedAt : row.createdAt ?? 0
    return ts >= hourAgo
  })
  if (recent.length >= 5) {
    telemetry.event('ai.forecast.weekly.rate_limited', { recentCount: recent.length, hourAgo })
    throw new Error('Rate limit: Too many weekly forecast requests, please try later')
  }

  let lastPrompt: string | null = null
  const llm = async (prompt: string) => {
    lastPrompt = prompt
    try {
      logLLMPrompt('WeeklyForecast', { weekStart: range.weekStart, weekEnd: range.weekEnd }, prompt)
      const output = await callGeminiJSON(prompt)
      logLLMOutput('WeeklyForecast', output)
      return output
    } catch (err) {
      logLLMError('WeeklyForecast', err)
      telemetry.event('ai.forecast.weekly.llm.error', {
        message: err instanceof Error ? err.message : String(err),
      })
      if (err instanceof GeminiOverloadedError) {
        throw new Error('Sage is guiding many weekly forecasts right now. Please try again in a moment.')
      }
      throw err
    }
  }

  telemetry.event('ai.forecast.weekly.generate.start', {
    hasZiWeiFocus: Boolean(args.ziweiFocus),
  })
  let insights
  try {
    insights = await generateForecast({
      derivedSnapshot: args.derivedSnapshot,
      type: 'weekly',
      period: range.weekTag,
      periodStart: range.weekStart,
      ziweiFocus: args.ziweiFocus ?? null,
      llm,
      telemetry: telemetry as Telemetry,
    })
  } catch (err) {
    telemetry.event('ai.forecast.weekly.generate.failure', {
      message: err instanceof Error ? err.message : String(err),
    })
    throw err
  }
  telemetry.event('ai.forecast.weekly.generate.success', {})

  const llmVersion = getGeminiModel()
  const promptHash = lastPrompt ? hash(lastPrompt) : undefined

  if (cached) {
    await deps.updateForecast({
      id: cached._id,
      insights,
      promptHash,
      llmVersion,
      now,
    })
    telemetry.event('ai.forecast.weekly.persist.update', { forecastId: String(cached._id ?? '') })
  } else {
    await deps.insertForecast({
      userId,
      weekStart: range.weekStart,
      weekEnd: range.weekEnd,
      weekHash,
      insights,
      promptHash,
      llmVersion,
      now,
    })
    telemetry.event('ai.forecast.weekly.persist.insert', {})
  }

  return insights
}

export const generateWeekly = action({
  args: {
    weekStart: v.string(),
    derivedSnapshot: v.any(),
    ziweiFocus: v.optional(
      v.object({
        weekOf: v.string(),
        theme: v.string(),
        focus: v.string(),
        action: v.string(),
        sourceAttribution: v.optional(
          v.array(
            v.object({
              label: v.string(),
              source: v.string(),
            }),
          ),
        ),
      }),
    ),
    forceFresh: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    return await executeGenerateWeekly(ctx, args as GenerateWeeklyArgs)
  },
})

export const getWeeklyRange = query({
  args: {
    startWeek: v.string(),
    weeks: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const clerkId = await requireUserId(ctx)
    const user = await ensureUser(ctx, clerkId)

    const normalizedStart = normalizeDate(args.startWeek)
    const anchor = new Date(`${normalizedStart}T00:00:00.000Z`)
    if (Number.isNaN(anchor.getTime())) {
      throw new Error(`Invalid startWeek: ${args.startWeek}`)
    }

    const weeks = Math.max(1, Math.min(args.weeks ?? 12, 24))
    const results: Array<Record<string, unknown>> = []

    for (let i = 0; i < weeks; i++) {
      const offsetDate = new Date(anchor.getTime() + i * WEEK_MS)
      const range = computeWeekRange(normalizeDate(offsetDate))
      const weekHash = hash(`${range.weekStart}|${range.weekEnd}`)
      const forecast = await ctx.db
        .query('forecasts')
        .withIndex('by_user_weekHash', (q: any) => q.eq('userId', user._id).eq('weekHash', weekHash))
        .unique()

      results.push({
        weekStart: range.weekStart,
        weekEnd: range.weekEnd,
        weekHash,
        insights: forecast?.insights ?? null,
        promptHash: forecast?.promptHash ?? null,
        llmVersion: forecast?.llmVersion ?? null,
        createdAt: forecast?.createdAt ?? null,
        updatedAt: forecast?.updatedAt ?? null,
      })
    }

    return results
  },
})
async function ensureUser(ctx: any, clerkId: string) {
  const existing = await ctx.db
    .query('users')
    .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
    .unique()
  if (existing) return existing
  const id = await ctx.db.insert('users', { clerkId })
  const doc = await ctx.db.get(id)
  if (!doc) throw new Error('Failed to create user')
  return doc
}
