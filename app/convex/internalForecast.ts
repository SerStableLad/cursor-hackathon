import { internalMutation, internalQuery } from './_generated/server'
import { v } from 'convex/values'

export const _getUserByClerkId = internalQuery({
  args: { clerkId: v.string() },
  handler: async (ctx, { clerkId }) => {
    return await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
      .unique()
  },
})

export const _getWeeklyByHash = internalQuery({
  args: {
    userId: v.id('users'),
    weekHash: v.string(),
  },
  handler: async (ctx, { userId, weekHash }) => {
    return await ctx.db
      .query('forecasts')
      .withIndex('by_user_weekHash', (q: any) => q.eq('userId', userId).eq('weekHash', weekHash))
      .unique()
  },
})

export const _listWeeklyByUser = internalQuery({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    return await ctx.db
      .query('forecasts')
      .withIndex('by_user', (q: any) => q.eq('userId', userId))
      .collect()
  },
})

export const _insertWeeklyForecast = internalMutation({
  args: {
    userId: v.id('users'),
    weekStart: v.string(),
    weekEnd: v.string(),
    weekHash: v.string(),
    insights: v.any(),
    promptHash: v.optional(v.string()),
    llmVersion: v.optional(v.string()),
    now: v.number(),
  },
  handler: async (ctx, args) => {
    const timestamp = args.now
    await ctx.db.insert('forecasts', {
      userId: args.userId,
      weekStart: args.weekStart,
      weekEnd: args.weekEnd,
      weekHash: args.weekHash,
      insights: args.insights,
      promptHash: args.promptHash,
      llmVersion: args.llmVersion,
      createdAt: timestamp,
      updatedAt: timestamp,
    } as any)
  },
})

export const _updateWeeklyForecast = internalMutation({
  args: {
    id: v.id('forecasts'),
    insights: v.any(),
    promptHash: v.optional(v.string()),
    llmVersion: v.optional(v.string()),
    now: v.number(),
  },
  handler: async (ctx, { id, insights, promptHash, llmVersion, now }) => {
    await ctx.db.patch(id, {
      insights,
      promptHash,
      llmVersion,
      updatedAt: now,
    } as any)
  },
})

export const _backfillForecastUpdatedAt = internalMutation({
  args: {
    id: v.id('forecasts'),
    now: v.number(),
  },
  handler: async (ctx, { id, now }) => {
    await ctx.db.patch(id, { updatedAt: now } as any)
  },
})
