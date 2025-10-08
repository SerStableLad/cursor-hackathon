import { internalMutation, internalQuery } from './_generated/server'
import type { Doc } from './_generated/dataModel'
import { v } from 'convex/values'
import { CompassDirection, FengShuiAreaId } from './schema'

export const _getUserByClerkId = internalQuery({
  args: { clerkId: v.string() },
  handler: async (ctx, { clerkId }) => {
    return await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
      .unique()
  },
})

export async function listAreasWithRecos(
  ctx: any,
  { userId, areasKey }: { userId: string; areasKey?: string },
) {
  const areas = (await ctx.db
    .query('fengshuiAreas')
    .withIndex('by_user', (q: any) => q.eq('userId', userId))
    .collect()) as Doc<'fengshuiAreas'>[]

  const filteredAreas = areasKey ? areas.filter((a) => a.areasKey === areasKey) : areas

  if (filteredAreas.length === 0) return []

  const recosByArea = new Map<string, Doc<'fengshuiRecommendations'>[]>()
  for (const area of filteredAreas) {
    const recos = (await ctx.db
      .query('fengshuiRecommendations')
      .withIndex('by_area_priority', (q: any) => q.eq('areaId', area._id))
      .collect()) as Doc<'fengshuiRecommendations'>[]
    recosByArea.set(area._id, recos)
  }

  return filteredAreas.map((area) => ({
    ...area,
    recos: recosByArea.get(area._id) ?? [],
  }))
}

export const _listAreasWithRecos = internalQuery({
  args: { userId: v.id('users'), areasKey: v.optional(v.string()) },
  handler: listAreasWithRecos,
})

export async function ensureArea(ctx: any, { userId, area, direction, label, areasKey, timestamp }: any) {
  const existing = await ctx.db
    .query('fengshuiAreas')
    .withIndex('by_user_area', (q: any) => q.eq('userId', userId).eq('area', area))
    .unique()

  if (existing) {
    await ctx.db.patch(existing._id, {
      direction,
      label,
      areasKey,
      updatedAt: timestamp,
    })
    return existing._id
  }

  return await ctx.db.insert('fengshuiAreas', {
    userId,
    area,
    direction,
    label,
    areasKey,
    updatedAt: timestamp,
  })
}

export const _ensureArea = internalMutation({
  args: {
    userId: v.id('users'),
    area: FengShuiAreaId,
    direction: CompassDirection,
    label: v.optional(v.string()),
    areasKey: v.optional(v.string()),
    timestamp: v.number(),
  },
  handler: ensureArea,
})

export async function replaceRecommendations(
  ctx: any,
  { userId, areaId, recommendations, generationTimestamp, areasKey }: any,
) {
  const existing = await ctx.db
    .query('fengshuiRecommendations')
    .withIndex('by_area', (q: any) => q.eq('areaId', areaId))
    .collect()

  for (const doc of existing) {
    await ctx.db.delete(doc._id)
  }

  for (const reco of recommendations) {
    await ctx.db.insert('fengshuiRecommendations', {
      userId,
      areaId,
      action: reco.action,
      explainer: reco.explainer,
      element: reco.element,
      priority: reco.priority,
      createdAt: generationTimestamp,
      areasKey,
    })
  }
}

export const _replaceRecommendations = internalMutation({
  args: {
    userId: v.id('users'),
    areaId: v.id('fengshuiAreas'),
    recommendations: v.array(
      v.object({
        action: v.string(),
        explainer: v.string(),
        element: v.optional(v.string()),
        priority: v.number(),
      }),
    ),
    generationTimestamp: v.number(),
    areasKey: v.optional(v.string()),
  },
  handler: replaceRecommendations,
})

export const _listRecentGenerations = internalQuery({
  args: { userId: v.id('users'), since: v.number() },
  handler: async (ctx, { userId, since }) => {
    const rows = await ctx.db
      .query('fengshuiRecommendations')
      .withIndex('by_user', (q: any) => q.eq('userId', userId))
      .collect()

    const seen = new Set<number>()
    for (const row of rows) {
      const ts = row.createdAt ?? 0
      if (ts >= since) seen.add(ts)
    }
    return Array.from(seen).sort((a, b) => b - a)
  },
})

export const _dropLegacyRecos = internalMutation({
  args: { batchSize: v.optional(v.number()) },
  handler: async (ctx, { batchSize = 100 }) => {
    try {
      const docs = await ctx.db.query('fengshuiRecos' as any).take(batchSize)
      for (const doc of docs) {
        await ctx.db.delete(doc._id)
      }
      return docs.length
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (/table/i.test(message) && /not found/i.test(message)) {
        // Legacy table already removed; nothing to do
        return 0
      }
      throw error
    }
  },
})
