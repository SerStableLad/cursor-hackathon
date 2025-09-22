import { query } from './_generated/server'
import { v } from 'convex/values'
import { requireUserId } from './authHelpers'

export const listLatest = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const clerkId = await requireUserId(ctx)
    const user = await ctx.db.query('users').withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId)).unique()
    if (!user) return []
    const docs = await ctx.db.query('fengshuiRecos').withIndex('by_user', (q: any) => q.eq('userId', user._id)).collect()
    const sorted = docs.sort((a: any, b: any) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
    const lim = args.limit ?? 1
    return sorted.slice(0, lim)
  },
})

