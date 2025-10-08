import { mutation } from './_generated/server'
import { requireUserId } from './authHelpers'

export const purge = mutation({
  args: {},
  handler: async (ctx) => {
    const clerkId = await requireUserId(ctx)
    const user = await ctx.db.query('users').withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId)).unique()
    if (!user) return 'ok'

    const userId = user._id
    // Delete dependent docs
    const forecasts = await ctx.db.query('forecasts').withIndex('by_user', (q: any) => q.eq('userId', userId)).collect()
    for (const d of forecasts) await ctx.db.delete(d._id)
    const fengAreas = await ctx.db
      .query('fengshuiAreas')
      .withIndex('by_user', (q: any) => q.eq('userId', userId))
      .collect()
    for (const area of fengAreas) {
      const recos = await ctx.db
        .query('fengshuiRecommendations')
        .withIndex('by_area', (q: any) => q.eq('areaId', area._id))
        .collect()
      for (const r of recos) await ctx.db.delete(r._id)
      await ctx.db.delete(area._id)
    }
    const plans = await ctx.db.query('dailyPlans').withIndex('by_user_date', (q: any) => q.eq('userId', userId)).collect()
    for (const p of plans) {
      const items = await ctx.db.query('dailyTaskItems').withIndex('by_plan', (q: any) => q.eq('planId', p._id)).collect()
      for (const it of items) await ctx.db.delete(it._id)
      await ctx.db.delete(p._id)
    }
    const logs = await ctx.db.query('logs').withIndex('by_user_date', (q: any) => q.eq('userId', userId)).collect()
    for (const l of logs) await ctx.db.delete(l._id)

    await ctx.db.delete(userId)
    return 'ok'
  },
})
