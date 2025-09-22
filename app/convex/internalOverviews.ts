import { internalMutation, internalQuery } from './_generated/server'
import { v } from 'convex/values'

export const _getOverviewBySnapshot = internalQuery({
  args: { userId: v.id('users'), snapshotHash: v.string() },
  handler: async (ctx, { userId, snapshotHash }) => {
    return await ctx.db
      .query('overviews')
      .withIndex('by_user_snapshot', (q: any) => q.eq('userId', userId).eq('snapshotHash', snapshotHash))
      .unique()
  },
})

export const _insertOverview = internalMutation({
  args: {
    userId: v.id('users'),
    snapshotHash: v.string(),
    overview: v.any(),
  },
  handler: async (ctx, { userId, snapshotHash, overview }) => {
    await ctx.db.insert('overviews', {
      userId,
      snapshotHash,
      overview,
      createdAt: Date.now(),
    } as any)
  },
})

export const _updateOverview = internalMutation({
  args: {
    id: v.id('overviews'),
    overview: v.any(),
  },
  handler: async (ctx, { id, overview }) => {
    await ctx.db.patch(id, { overview, createdAt: Date.now() } as any)
  },
})
