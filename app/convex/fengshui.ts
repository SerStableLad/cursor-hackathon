import { action, mutation, query } from './_generated/server'
import { v } from 'convex/values'
import { requireUserId } from './authHelpers'
import { internal } from './_generated/api'
import { listAreasWithRecos } from './internalFengShui'

async function resolveFengShuiUser(ctx: any) {
  const clerkId = await requireUserId(ctx)
  const user = await ctx.db
    .query('users')
    .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
    .unique()
  return user ?? null
}

export async function computeHasRecommendationsForUser(ctx: any): Promise<{ hasAny: boolean }> {
  const user = await resolveFengShuiUser(ctx)
  if (!user) return { hasAny: false }

  const anyRecommendation = await ctx.db
    .query('fengshuiRecommendations')
    .withIndex('by_user', (q: any) => q.eq('userId', user._id))
    .take(1)

  return { hasAny: anyRecommendation.length > 0 }
}

export const hasRecommendationsForUser = query({
  args: {},
  handler: computeHasRecommendationsForUser,
})

export async function computeLatestRecommendations(ctx: any, args: { limit?: number }) {
  const user = await resolveFengShuiUser(ctx)
  if (!user) return []

  const areas = await ctx.db
    .query('fengshuiAreas')
    .withIndex('by_user', (q: any) => q.eq('userId', user._id))
    .collect()

  if (areas.length === 0) return []

  const grouped = new Map<string, { key: string; updatedAt: number }>()
  for (const area of areas as any[]) {
    const key = area.areasKey ?? '__legacy__'
    const entry = grouped.get(key) ?? { key, updatedAt: 0 }
    entry.updatedAt = Math.max(entry.updatedAt, area.updatedAt ?? 0)
    grouped.set(key, entry)
  }

  const orderedKeys = Array.from(grouped.values()).sort((a, b) => b.updatedAt - a.updatedAt)
  const limit = args.limit ?? 1
  const selected = orderedKeys.slice(0, limit)

  const results: any[] = []
  for (const { key } of selected) {
    const areasWithRecos = (await listAreasWithRecos(ctx, {
      userId: user._id,
      areasKey: key === '__legacy__' ? undefined : key,
    })) as any[]
    if (areasWithRecos.length === 0) continue

    const recos = areasWithRecos
      .flatMap((area: any) =>
        (area.recos as any[])
          .slice()
          .sort((a: any, b: any) => (a.priority ?? 0) - (b.priority ?? 0))
          .map((reco: any) => ({
            area: area.area,
            action: reco.action,
            rationale: reco.explainer,
            priority: reco.priority,
            element: reco.element ?? undefined,
          })),
      )
      .sort((a, b) => a.priority - b.priority)

    results.push({
      areasKey: key === '__legacy__' ? null : key,
      areas: areasWithRecos.map((area: any) => {
        const sortedAreaRecos = (Array.isArray(area.recos) ? [...area.recos] : []).sort(
          (a: any, b: any) => (a.priority ?? 0) - (b.priority ?? 0),
        )
        return {
          id: area._id,
          area: area.area,
          direction: area.direction,
          label: area.label ?? null,
          updatedAt: area.updatedAt ?? null,
          recos: sortedAreaRecos.map((reco) => ({
            id: reco._id,
            action: reco.action,
            explainer: reco.explainer,
            element: reco.element ?? null,
            priority: reco.priority,
            createdAt: reco.createdAt ?? null,
          })),
        }
      }),
      recos,
    })
  }

  return results
}

export const listLatest = query({
  args: { limit: v.optional(v.number()) },
  handler: computeLatestRecommendations,
})

export const sendPartnerInvite = action({
  args: {
    email: v.string(),
    birthdate: v.string(),
    inviteType: v.literal('fengshui'),
    timezone: v.string(),
  },
  handler: async (ctx, args) => {
    await requireUserId(ctx)
    console.log('[fengshui] partner invite requested', {
      email: args.email,
      birthdate: args.birthdate,
      inviteType: args.inviteType,
      timezone: args.timezone,
    })
    return { ok: true }
  },
})

export const scheduleLegacyCleanup = mutation({
  args: {
    delayMs: v.optional(v.number()),
    batchSize: v.optional(v.number()),
  },
  handler: async (ctx, { delayMs = 1000 * 60 * 60 * 24 * 7, batchSize }) => {
    await requireUserId(ctx)
    await ctx.scheduler.runAfter(delayMs, internal.internalFengShui._dropLegacyRecos, {
      batchSize,
    })
    return { scheduledInMs: delayMs, batchSize: batchSize ?? null }
  },
})
