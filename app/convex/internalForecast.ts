import { internalQuery, internalMutation } from './_generated/server'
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

export const _listForecastsByUserType = internalQuery({
  args: {
    userId: v.id('users'),
    type: v.union(v.literal('daily'), v.literal('weekly'), v.literal('monthly'), v.literal('yearly')),
  },
  handler: async (ctx, { userId, type }) => {
    return await ctx.db
      .query('forecasts')
      .withIndex('by_user_type', (q: any) => q.eq('userId', userId).eq('type', type))
      .collect()
  },
})

export const _listForecastsByUser = internalQuery({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    return await ctx.db
      .query('forecasts')
      .withIndex('by_user', (q: any) => q.eq('userId', userId))
      .collect()
  },
})

export const _insertForecast = internalMutation({
  args: {
    userId: v.id('users'),
    type: v.union(v.literal('daily'), v.literal('weekly'), v.literal('monthly'), v.literal('yearly')),
    insights: v.any(),
    periodHash: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert('forecasts', {
      userId: args.userId,
      type: args.type,
      insights: args.insights,
      periodHash: args.periodHash,
      createdAt: Date.now(),
    } as any)
  },
})

export const _updateForecast = internalMutation({
  args: {
    id: v.id('forecasts'),
    insights: v.any(),
  },
  handler: async (ctx, { id, insights }) => {
    await ctx.db.patch(id, { insights, createdAt: Date.now() } as any)
  },
})
