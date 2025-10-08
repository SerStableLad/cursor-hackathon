import { describe, expect, it } from 'vitest'
import { createCtx } from './convex-harness'
import { ensureArea, replaceRecommendations } from '../../convex/internalFengShui'

async function listRecommendations(ctx: any, areaId: string) {
  return await ctx.db
    .query('fengshuiRecommendations')
    .withIndex('by_area', (q: any) => q.eq('areaId', areaId))
    .order('asc')
    .collect()
}

describe('feng shui persistence helpers', () => {
  it('upserts area metadata and replaces recommendations atomically per area', async () => {
    const ctx = createCtx('user_1')
    const userId = await ctx.db.insert('users', { clerkId: 'user_1' })

    const areasKey = 'bedroom|living'
    const timestamp = 1_710_000_000_000

    const areaId = await ensureArea(ctx as any, {
      userId,
      area: 'bedroom',
      direction: 'north',
      label: 'Primary Bedroom',
      areasKey,
      timestamp,
    })

    const storedArea = await ctx.db.get(areaId)
    expect(storedArea?.direction).toBe('north')
    expect(storedArea?.label).toBe('Primary Bedroom')
    expect(storedArea?.areasKey).toBe(areasKey)
    expect(storedArea?.updatedAt).toBe(timestamp)

    await replaceRecommendations(ctx as any, {
      userId,
      areaId,
      generationTimestamp: timestamp,
      areasKey,
      recommendations: [
        { action: 'Add warm lamp', explainer: 'Fire supports Wood day master', element: '🔥', priority: 2 },
        { action: 'Declutter nightstand', explainer: 'Metal trims excess Wood', element: '🌬️', priority: 1 },
      ],
    })

    const firstPass = await listRecommendations(ctx, areaId)
    expect(
      firstPass
        .map((r: any) => ({ action: r.action, priority: r.priority }))
        .sort((a, b) => a.priority - b.priority),
    ).toEqual([
      { action: 'Declutter nightstand', priority: 1 },
      { action: 'Add warm lamp', priority: 2 },
    ])

    // Update area metadata and replace recommendations with a new set
    await ensureArea(ctx as any, {
      userId,
      area: 'bedroom',
      direction: 'northEast',
      label: 'Master Suite',
      areasKey,
      timestamp: timestamp + 1000,
    })

    await replaceRecommendations(ctx as any, {
      userId,
      areaId,
      generationTimestamp: timestamp + 1000,
      areasKey,
      recommendations: [
        { action: 'Use teal bedding', explainer: 'Water nourishes Wood', element: '🌊', priority: 1 },
        { action: 'Ground with ceramic vase', explainer: 'Earth steadies excess Wood', element: '🌍', priority: 3 },
      ],
    })

    const storedAreaAfterUpdate = await ctx.db.get(areaId)
    expect(storedAreaAfterUpdate?.direction).toBe('northEast')
    expect(storedAreaAfterUpdate?.label).toBe('Master Suite')
    expect(storedAreaAfterUpdate?.updatedAt).toBe(timestamp + 1000)

    const secondPass = await listRecommendations(ctx, areaId)
    expect(secondPass).toHaveLength(2)
    const sortedSecond = secondPass.sort((a: any, b: any) => a.priority - b.priority)
    expect(sortedSecond.map((r: any) => r.action)).toEqual([
      'Use teal bedding',
      'Ground with ceramic vase',
    ])
    expect(sortedSecond.map((r: any) => r.createdAt)).toEqual([timestamp + 1000, timestamp + 1000])
    expect(sortedSecond.map((r: any) => r.element)).toEqual(['🌊', '🌍'])
    expect(new Set(sortedSecond.map((r: any) => r.priority))).toEqual(new Set([1, 3]))
  })
})
