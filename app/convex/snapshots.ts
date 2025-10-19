import { query } from './_generated/server'
import { requireUserId } from './authHelpers'

export const hasSnapshot = query({
  args: {},
  handler: async (ctx): Promise<boolean> => {
    const clerkId = await requireUserId(ctx)
    const user = await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
      .unique()
    if (!user) return false

    const docs = await ctx.db
      .query('snapshots')
      .withIndex('by_user', (q: any) => q.eq('userId', user._id))
      .take(1)
    return docs.length > 0
  },
})

export const latest = query({
  args: {},
  handler: async (ctx): Promise<{
    snapshotHash: string
    baziData: unknown
    ziweiData: unknown
    provenance: Record<string, unknown> | null
  } | null> => {
    const clerkId = await requireUserId(ctx)
    const user = await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
      .unique()
    if (!user) return null

    const docs = await ctx.db
      .query('snapshots')
      .withIndex('by_user', (q: any) => q.eq('userId', user._id))
      .collect()

    if (docs.length === 0) return null
    const latest = docs.reduce((mostRecent: any, doc: any) => {
      if (!mostRecent) return doc
      const current = typeof doc.updatedAt === 'number' ? doc.updatedAt : doc.createdAt ?? doc._creationTime
      const previous = typeof mostRecent.updatedAt === 'number' ? mostRecent.updatedAt : mostRecent.createdAt ?? mostRecent._creationTime
      return current > previous ? doc : mostRecent
    }, docs[0])

    return {
      snapshotHash: latest.snapshotHash,
      baziData: latest.baziData,
      ziweiData: latest.ziweiData,
      provenance: latest.provenance ?? null,
    }
  },
})
