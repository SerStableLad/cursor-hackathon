import { v } from 'convex/values'
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'
import { requireUserId } from './authHelpers'
import { hash, normalizeDate } from './utils'
import { executeGenerateNarrative, type GenerateNarrativeArgs } from './aiRelationships'
import type { DerivedSnapshot } from '../src/lib/zod-schemas/derived'
import { validateDerivedSnapshot } from '../src/lib/zod-schemas/derived'
import { api } from './_generated/api'

export type NarrativePoint = {
  title: string
  insight: string
  action: string
}

export type CompatibilityNarrative = {
  synergy: NarrativePoint[]
  conflict: NarrativePoint[]
  provenance: {
    prompt?: string
    promptHash?: string
    llmVersion?: string
    generatedAt?: number
    cacheStatus?: 'hit' | 'miss' | 'fallback'
  }
}

export type RelationshipContact = {
  email?: string
  phone?: string
  inviteOptIn?: boolean
  note?: string
}

export type UpsertRelationshipArgs = {
  name: string
  birthdate: string
  relationType: string
  contact?: RelationshipContact | null
  relationshipId?: string
  relatedUserId?: string | null
}

type RelationshipDoc = Doc<'relationships'>
type RelationshipId = Id<'relationships'>
type UserId = Id<'users'>
type SnapshotDoc = Doc<'snapshots'>

type RelationshipInsert = Omit<RelationshipDoc, '_id' | '_creationTime'>
type RelationshipPatch = Partial<Omit<RelationshipInsert, 'userId' | 'createdAt'>>

type UpsertDeps = {
  fetchUserByClerkId: (clerkId: string) => Promise<Doc<'users'> | null>
  insertUser: (clerkId: string) => Promise<Doc<'users'>>
  listRelationships: (userId: UserId, limit: number) => Promise<RelationshipDoc[]>
  getRelationshipById: (id: RelationshipId) => Promise<RelationshipDoc | null>
  getRelationshipByPairHash: (userId: UserId, pairHash: string) => Promise<RelationshipDoc | null>
  insertRelationship: (input: RelationshipInsert) => Promise<RelationshipId>
  updateRelationship: (id: RelationshipId, patch: RelationshipPatch) => Promise<void>
  generateNarrative: (input: GenerateNarrativeArgs) => Promise<CompatibilityNarrative>
  getLatestSnapshot: (userId: UserId) => Promise<DerivedSnapshot | null>
  now: () => number
}

function sanitizeContact(contact?: RelationshipContact | null): RelationshipContact | undefined {
  if (!contact) return undefined
  const next: RelationshipContact = {}
  if (contact.email) next.email = contact.email.trim()
  if (contact.phone) next.phone = contact.phone.trim()
  if (typeof contact.inviteOptIn === 'boolean') next.inviteOptIn = contact.inviteOptIn
  if (contact.note) next.note = contact.note.trim()
  return Object.keys(next).length ? next : undefined
}

function createDeps(ctx: MutationCtx): UpsertDeps {
  return {
    fetchUserByClerkId: async (clerkId) =>
      (await ctx.db
        .query('users')
        .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
        .unique()) as Doc<'users'> | null,
    insertUser: async (clerkId) => {
      const id = (await ctx.db.insert('users', { clerkId })) as UserId
      const doc = (await ctx.db.get(id)) as Doc<'users'> | null
      if (!doc) throw new Error('Failed to materialize user after insert')
      return doc
    },
    listRelationships: async (userId, limit) =>
      (await ctx.db
        .query('relationships')
        .withIndex('by_user', (q: any) => q.eq('userId', userId as any))
        .take(limit)) as Doc<'relationships'>[],
    getRelationshipById: async (id) => (await ctx.db.get(id)) as RelationshipDoc | null,
    getRelationshipByPairHash: async (userId, pairHash) =>
      (await ctx.db
        .query('relationships')
        .withIndex('by_user_pairHash', (q: any) => q.eq('userId', userId as any).eq('pairHash', pairHash))
        .unique()) as RelationshipDoc | null,
    insertRelationship: async (input) =>
      (await ctx.db.insert('relationships', input as RelationshipInsert)) as RelationshipId,
    updateRelationship: async (id, patch) => {
      await ctx.db.patch(id, patch as RelationshipPatch)
    },
    getLatestSnapshot: async (userId) => {
      const docs = (await ctx.db
        .query('snapshots')
        .withIndex('by_user', (q: any) => q.eq('userId', userId as any))
        .collect()) as SnapshotDoc[]
      if (!Array.isArray(docs) || docs.length === 0) {
        return null
      }
      const latest = docs.reduce((current: SnapshotDoc | null, doc) => {
        if (!current) return doc
        const currentTs =
          typeof current.updatedAt === 'number'
            ? current.updatedAt
            : typeof current.createdAt === 'number'
              ? current.createdAt
              : current._creationTime
        const docTs =
          typeof doc.updatedAt === 'number'
            ? doc.updatedAt
            : typeof doc.createdAt === 'number'
              ? doc.createdAt
              : doc._creationTime
        return docTs > currentTs ? doc : current
      }, null as SnapshotDoc | null)

      const candidate = latest?.baziData ?? null
      if (!candidate || typeof candidate !== 'object') {
        return null
      }
      const validation = validateDerivedSnapshot(candidate)
      if (validation.ok !== true) {
        return null
      }
      return candidate as DerivedSnapshot
    },
    generateNarrative: async (input) =>
      await executeGenerateNarrative({
        userId: input.userId,
        pairHash: input.pairHash,
        birthdateHash: input.birthdateHash,
        relationType: input.relationType,
        name: input.name,
        userSnapshot: input.userSnapshot ?? null,
        contactSnapshot: input.contactSnapshot ?? null,
        contact: input.contact ?? null,
        existingNarrative: input.existingNarrative ?? null,
        forceFresh: Boolean(input.forceFresh),
      }),
    now: () => Date.now(),
  }
}

export async function upsertImpl(
  ctx: MutationCtx,
  args: UpsertRelationshipArgs,
  overrides: Partial<UpsertDeps> = {},
): Promise<Id<'relationships'>> {
  const clerkId = await requireUserId(ctx)
  const deps = { ...createDeps(ctx), ...overrides } as UpsertDeps

  let user = await deps.fetchUserByClerkId(clerkId)
  if (!user) {
    user = await deps.insertUser(clerkId)
  }

  const userId = user._id as Id<'users'>
  const normalizedBirthdate = normalizeDate(args.birthdate)
  const birthdateHash = hash(`${userId}|${normalizedBirthdate}`)
  const pairHash = hash(`${userId}|${normalizedBirthdate}|${args.relationType}`)

  let existing: Doc<'relationships'> | null = null
  if (args.relationshipId) {
    const relationshipId = args.relationshipId as Id<'relationships'>
    const doc = await deps.getRelationshipById(relationshipId)
    if (doc && doc.userId === userId) {
      existing = doc
    }
  }
  if (!existing) {
    existing = await deps.getRelationshipByPairHash(userId, pairHash)
  }

  if (!existing) {
    const total = await deps.listRelationships(userId, 21)
    if (total.length >= 20) {
      throw new Error('Relationship cap reached (20 people). Remove someone to add a new connection.')
    }
  }

  const sanitizedContact = sanitizeContact(args.contact)
  const contactForGenerator = sanitizedContact !== undefined ? sanitizedContact : existing?.contact ?? null

  const userSnapshot = await deps.getLatestSnapshot(userId)
  const requestedRelatedUserId = args.relatedUserId as Id<'users'> | null | undefined
  const effectiveRelatedUserId = (requestedRelatedUserId ?? (existing?.relatedUserId as Id<'users'> | undefined)) ?? undefined
  const contactSnapshot = effectiveRelatedUserId ? await deps.getLatestSnapshot(effectiveRelatedUserId) : null

  const narrative = await deps.generateNarrative({
    userId,
    pairHash,
    birthdateHash,
    relationType: args.relationType,
    name: args.name,
    userSnapshot,
    contactSnapshot,
    contact: contactForGenerator,
    existingNarrative: existing?.compatibilityNarrative ?? null,
    forceFresh: true,
  })

  const now = deps.now()
  const promptText = narrative.provenance?.prompt
  const promptHash = narrative.provenance?.promptHash
  const llmVersion = narrative.provenance?.llmVersion
  const relatedUserId = effectiveRelatedUserId
  const priorPrompt = existing ? ((existing as any)?.prompt as string | undefined) : undefined

  if (existing) {
    const patch: RelationshipPatch = {
      name: args.name,
      relationType: args.relationType,
      birthdateHash,
      pairHash,
      compatibilityNarrative: narrative,
      promptHash,
      llmVersion,
      updatedAt: now,
      relatedUserId: relatedUserId ?? existing.relatedUserId ?? undefined,
    }
    if (sanitizedContact !== undefined) {
      patch.contact = sanitizedContact
    }
    const nextPrompt = promptText ?? priorPrompt
    if (nextPrompt !== undefined) {
      (patch as RelationshipPatch & { prompt?: string }).prompt = nextPrompt
    }
    await deps.updateRelationship(existing._id as Id<'relationships'>, patch)
    return existing._id as Id<'relationships'>
  }

  const insertDoc: RelationshipInsert = {
    userId,
    relatedUserId: relatedUserId ?? undefined,
    name: args.name,
    relationType: args.relationType,
    birthdateHash,
    pairHash,
    compatibilityNarrative: narrative,
    promptHash,
    llmVersion,
    createdAt: now,
    updatedAt: now,
  }
  if (sanitizedContact !== undefined) {
    insertDoc.contact = sanitizedContact
  }
  if (promptText !== undefined) {
    (insertDoc as RelationshipInsert & { prompt?: string }).prompt = promptText
  }

  return await deps.insertRelationship(insertDoc)
}

export async function listImpl(ctx: QueryCtx): Promise<RelationshipDoc[]> {
  const clerkId = await requireUserId(ctx)
  const user = await ctx.db
    .query('users')
    .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
    .unique()
  if (!user) return []
  return (await ctx.db
    .query('relationships')
    .withIndex('by_user', (q: any) => q.eq('userId', user._id))
    .collect()) as RelationshipDoc[]
}

export async function removeImpl(ctx: MutationCtx, args: { id: string }): Promise<void> {
  const clerkId = await requireUserId(ctx)
  const user = await ctx.db
    .query('users')
    .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
    .unique()
  if (!user) return
  const relationshipId = args.id as RelationshipId
  const doc = await ctx.db.get(relationshipId)
  if (!doc || doc.userId !== user._id) return
  await ctx.db.delete(relationshipId)
}

export const upsert = mutation({
  args: {
    name: v.string(),
    birthdate: v.string(),
    relationType: v.string(),
    contact: v.optional(
      v.object({
        email: v.optional(v.string()),
        phone: v.optional(v.string()),
        inviteOptIn: v.optional(v.boolean()),
        note: v.optional(v.string()),
      }),
    ),
    relationshipId: v.optional(v.string()),
    relatedUserId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await upsertImpl(ctx, args as UpsertRelationshipArgs)
  },
})

export const list = query({
  args: {},
  handler: async (ctx) => {
    return await listImpl(ctx)
  },
})

export const remove = mutation({
  args: {
    id: v.string(),
  },
  handler: async (ctx, args) => {
    await removeImpl(ctx, args)
  },
})
