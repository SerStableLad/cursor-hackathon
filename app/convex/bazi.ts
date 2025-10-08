import { mutation, query } from './_generated/server'
import { v } from 'convex/values'
import { requireUserId } from './authHelpers'

export const saveDerived = mutation({
  args: { snapshot: v.any() },
  handler: async (ctx, { snapshot }) => {
    const clerkId = await requireUserId(ctx)
    // Find or create user
    let user = await ctx.db.query('users').withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId)).unique()
    if (!user) {
      const id = await ctx.db.insert('users', { clerkId })
      user = await ctx.db.get(id)
    }
    if (!user) throw new Error('User creation failed')

    // Persist derived-only snapshot (no raw inputs)
    await ctx.db.insert('baziSnapshots', {
      userId: user._id,
      pillars: snapshot?.pillars,
      dayMaster: snapshot?.dayMaster,
      elementScores: snapshot?.elementScores,
      imbalanceSummary: snapshot?.imbalanceSummary?.comment ?? '',
      nameAnalysis: snapshot?.nameAnalysis,
      snapshot,
      createdAt: Date.now(),
    } as any)

    return 'ok'
  },
})

export const latest = query({
  args: {},
  handler: async (ctx) => {
    const clerkId = await requireUserId(ctx)
    const user = await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
      .unique()
    if (!user) return null

    const snapshots = await ctx.db
      .query('baziSnapshots')
      .withIndex('by_user', (q: any) => q.eq('userId', user._id))
      .order('desc')
      .take(1)

    const latestSnapshot = snapshots[0]
    if (!latestSnapshot) return null

    if (latestSnapshot.snapshot) {
      return latestSnapshot.snapshot
    }

    return {
      pillars: latestSnapshot.pillars,
      dayMaster: latestSnapshot.dayMaster,
      elementScores: latestSnapshot.elementScores,
      imbalanceSummary: {
        comment: latestSnapshot.imbalanceSummary ?? '',
        dominant: [],
        lacking: [],
      },
      nameAnalysis: latestSnapshot.nameAnalysis ?? null,
    }
  },
})

export const hasSnapshot = query({
  args: {},
  handler: async (ctx) => {
    const clerkId = await requireUserId(ctx)
    const user = await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
      .unique()
    if (!user) return false

    const existing = await ctx.db
      .query('baziSnapshots')
      .withIndex('by_user', (q: any) => q.eq('userId', user._id))
      .collect()
    return existing.length > 0
  },
})
