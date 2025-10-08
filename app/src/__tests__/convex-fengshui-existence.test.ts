import { describe, expect, it } from 'vitest'
import { createCtx } from './convex-harness'
import { computeHasRecommendationsForUser } from '../../convex/fengshui'

function trackIndexUsage(ctx: any) {
  const usage: Array<{ table: string; index: string }> = []
  const originalQuery = ctx.db.query.bind(ctx.db)
  ctx.db.query = ((table: string) => {
    const queryResult = originalQuery(table)
    const originalWithIndex = queryResult.withIndex.bind(queryResult)
    queryResult.withIndex = (indexName: string, ...rest: any[]) => {
      usage.push({ table, index: indexName })
      return originalWithIndex(indexName, ...rest)
    }
    return queryResult
  }) as any
  return usage
}

describe('api.fengshui.hasRecommendationsForUser', () => {
  it('returns hasAny=false when no recommendations exist and uses the user index', async () => {
    const ctx = createCtx('clerk-user-1')
    const userId = await ctx.db.insert('users', { clerkId: 'clerk-user-1' })
    const indexUsage = trackIndexUsage(ctx)

    const result = await computeHasRecommendationsForUser(ctx as any)

    expect(result).toEqual({ hasAny: false })
    expect(indexUsage.some((entry) => entry.table === 'fengshuiRecommendations' && entry.index === 'by_user')).toBe(true)
    // Ensure the user doc exists but there are no recommendations
    expect(await ctx.db.query('fengshuiRecommendations').withIndex('by_user', (q: any) => q.eq('userId', userId)).collect()).toHaveLength(0)
  })

  it('returns hasAny=true when at least one recommendation exists for the user', async () => {
    const ctx = createCtx('clerk-user-2')
    const userId = await ctx.db.insert('users', { clerkId: 'clerk-user-2' })

    const areaId = await ctx.db.insert('fengshuiAreas', {
      userId,
      area: 'bedroom',
      direction: 'north',
      label: 'Master Bedroom',
      areasKey: 'bedroom',
      updatedAt: Date.now(),
    })

    await ctx.db.insert('fengshuiRecommendations', {
      userId,
      areaId,
      action: 'Add warm lighting',
      explainer: 'Fire enhances the sector',
      priority: 1,
      createdAt: Date.now(),
      areasKey: 'bedroom',
    })

    const result = await computeHasRecommendationsForUser(ctx as any)

    expect(result).toEqual({ hasAny: true })
  })
})
