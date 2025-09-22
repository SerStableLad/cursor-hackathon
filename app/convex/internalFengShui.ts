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

export const _listFengByUser = internalQuery({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    return await ctx.db
      .query('fengshuiRecos')
      .withIndex('by_user', (q: any) => q.eq('userId', userId))
      .collect()
  },
})

export const _getFengByAreasKey = internalQuery({
  args: { userId: v.id('users'), areasKey: v.string() },
  handler: async (ctx, { userId, areasKey }) => {
    return await ctx.db
      .query('fengshuiRecos')
      .withIndex('by_user_areasKey', (q: any) => q.eq('userId', userId).eq('areasKey', areasKey))
      .unique()
  },
})

export const _insertFeng = internalMutation({
  args: {
    userId: v.id('users'),
    locationType: v.union(v.literal('bedroom'), v.literal('entrance'), v.literal('study'), v.literal('living'), v.literal('workstation')),
    areasKey: v.string(),
    recos: v.any(),
  },
  handler: async (ctx, { userId, locationType, areasKey, recos }) => {
    await ctx.db.insert('fengshuiRecos', {
      userId,
      locationType,
      areasKey,
      recos,
      createdAt: Date.now(),
    } as any)
  },
})

export const _updateFeng = internalMutation({
  args: {
    id: v.id('fengshuiRecos'),
    recos: v.any(),
  },
  handler: async (ctx, { id, recos }) => {
    await ctx.db.patch(id, { recos, createdAt: Date.now() } as any)
  },
})
