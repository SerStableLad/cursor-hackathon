import { v } from 'convex/values'
import { action, query } from './_generated/server'
import { internal } from './_generated/api'
import { requireUserId } from './authHelpers'
import { generateForecast, type ForecastType } from '../src/lib/ai/forecast'
import { callGeminiJSON, logLLMPrompt, logLLMOutput, logLLMError } from './llm'

function hash(input: string): string {
  // lightweight, stable hash
  let h = 0
  for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) | 0
  return `${h >>> 0}`
}

function isCurrent(type: ForecastType, period: string, createdAt: number | undefined): boolean {
  if (!createdAt) return false
  const d = new Date(createdAt)
  if (type === 'daily') {
    const tag = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
    return tag === period
  }
  if (type === 'monthly') {
    const tag = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    return tag === period
  }
  if (type === 'weekly') {
    const onejan = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
    const millis = d.getTime() - onejan.getTime()
    const week = Math.ceil((millis / 86400000 + onejan.getUTCDay() + 1) / 7)
    const tag = `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
    return tag === period
  }
  const tag = `${d.getUTCFullYear()}`
  return period.startsWith(tag)
}

export const generate = action({
  args: {
    type: v.union(v.literal('daily'), v.literal('weekly'), v.literal('monthly'), v.literal('yearly')),
    period: v.string(),
    derivedSnapshot: v.any(),
    forceFresh: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<any> => {
    const clerkId = await requireUserId(ctx)
    let user = (await ctx.runQuery(internal.internalForecast._getUserByClerkId, { clerkId })) as any
    if (!user) {
      user = (await ctx.runMutation(internal.internalUsers.ensureUserByClerkId, { clerkId })) as any
    }

    const periodHash = hash(`${args.type}:${args.period}`)

    // Cache lookup (skip when forceFresh=true)
    const existing = (await ctx.runQuery(internal.internalForecast._listForecastsByUserType, {
      userId: user._id,
      type: args.type,
    })) as any[]
    const cached: any = existing.find((f: any) => f.periodHash === periodHash)
    if (cached && !args.forceFresh && isCurrent(args.type as ForecastType, args.period, cached.createdAt)) return cached.insights

    // Rate limit: max 5 per hour per user
    const oneHourAgo = Date.now() - 60 * 60 * 1000
    const recent = (await ctx.runQuery(internal.internalForecast._listForecastsByUser, { userId: user._id })).filter(
      (d: any) => (d.createdAt ?? 0) >= oneHourAgo,
    )
    if (recent.length >= 5) throw new Error('Rate limit: Too many forecast requests, please try later')

    const llm = async (prompt: string) => {
      try {
        logLLMPrompt('Forecast', { type: args.type, period: args.period }, prompt)
        const out = await callGeminiJSON(prompt)
        logLLMOutput('Forecast', out)
        return out
      } catch (e) {
        logLLMError('Forecast', e)
        throw e
      }
    }
    const insights = await generateForecast({
      derivedSnapshot: args.derivedSnapshot,
      type: args.type as ForecastType,
      period: args.period,
      llm,
      telemetry: { event: (name, data) => console.log(`[telemetry] ${name}`, data) },
    })

    // Persist: upsert by (userId,type,periodHash)
    if (cached) {
      await ctx.runMutation(internal.internalForecast._updateForecast, { id: cached._id, insights } as any)
    } else {
      await ctx.runMutation(internal.internalForecast._insertForecast, {
        userId: user._id,
        type: args.type,
        insights,
        periodHash,
      } as any)
    }

    return insights
  },
})

// Internal helpers moved to convex/internalForecast.ts to avoid circular type refs

export const getCurrent = query({
  args: {
    type: v.union(v.literal('daily'), v.literal('weekly'), v.literal('monthly')),
    period: v.string(),
  },
  handler: async (ctx, args) => {
    const clerkId = await requireUserId(ctx)
    const user = await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
      .unique()
    if (!user) return null

    const periodHash = hash(`${args.type}:${args.period}`)
    const existing = await ctx.db
      .query('forecasts')
      .withIndex('by_user_type', (q: any) => q.eq('userId', user._id).eq('type', args.type))
      .collect()
    const match = existing.find((f: any) => f.periodHash === periodHash)
    if (!match) return null
    if (!isCurrent(args.type as ForecastType, args.period, match.createdAt)) return null
    return match.insights
  },
})
