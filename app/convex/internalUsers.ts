import { internalMutation } from './_generated/server'
import { v } from 'convex/values'

export const ensureUserByClerkId = internalMutation({
  args: { clerkId: v.string() },
  handler: async (ctx, { clerkId }) => {
    const existing = await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
      .unique()
    if (existing) return existing
    const id = await ctx.db.insert('users', { clerkId })
    const doc = await ctx.db.get(id)
    return doc
  },
})

