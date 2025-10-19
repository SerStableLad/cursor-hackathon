import { internalMutation, internalQuery } from './_generated/server'
import { v } from 'convex/values'

export const _getByInputHash = internalQuery({
  args: {
    userId: v.id('users'),
    inputHash: v.string(),
  },
  handler: async (ctx, { userId, inputHash }) => {
    return await ctx.db
      .query('snapshots')
      .withIndex('by_user_inputHash', (q: any) => q.eq('userId', userId).eq('inputHash', inputHash))
      .unique()
  },
})

export const _getBySnapshotHash = internalQuery({
  args: {
    userId: v.id('users'),
    snapshotHash: v.string(),
  },
  handler: async (ctx, { userId, snapshotHash }) => {
    return await ctx.db
      .query('snapshots')
      .withIndex('by_user_snapshotHash', (q: any) => q.eq('userId', userId).eq('snapshotHash', snapshotHash))
      .unique()
  },
})

export const _insertSnapshot = internalMutation({
  args: {
    userId: v.id('users'),
    inputHash: v.string(),
    snapshotHash: v.string(),
    hashedBirth: v.object({
      surname: v.string(),
      givenName: v.string(),
      birthDate: v.string(),
      birthTime: v.optional(v.string()),
    }),
    baziData: v.any(),
    ziweiData: v.any(),
    provenance: v.object({
      promptHash: v.optional(v.string()),
      llmVersion: v.optional(v.string()),
      generatedAt: v.optional(v.number()),
    }),
    createdAt: v.number(),
    updatedAt: v.number(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert('snapshots', args as any)
  },
})

export const _updateSnapshot = internalMutation({
  args: {
    id: v.id('snapshots'),
    snapshotHash: v.optional(v.string()),
    inputHash: v.optional(v.string()),
    hashedBirth: v.optional(
      v.object({
        surname: v.string(),
        givenName: v.string(),
        birthDate: v.string(),
        birthTime: v.optional(v.string()),
      }),
    ),
    baziData: v.optional(v.any()),
    ziweiData: v.optional(v.any()),
    provenance: v.optional(
      v.object({
        promptHash: v.optional(v.string()),
        llmVersion: v.optional(v.string()),
        generatedAt: v.optional(v.number()),
      }),
    ),
    updatedAt: v.optional(v.number()),
  },
  handler: async (ctx, { id, ...rest }) => {
    await ctx.db.patch(id, rest as any)
  },
})
