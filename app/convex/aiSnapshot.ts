import { action, type ActionCtx } from './_generated/server'
import { v } from 'convex/values'
import { requireUserId } from './authHelpers'
import { hash } from './utils'
import { callGeminiJSON, logLLMPrompt, logLLMOutput, logLLMError, getGeminiModel } from './llm'
import type { DerivedSnapshot } from '../src/lib/zod-schemas/derived'
import { ZiWeiSnapshotSchema, type ZiWeiSnapshot } from '../src/lib/zod-schemas/ziwei'
import { internal } from './_generated/api'

type HashedBirth = {
  surname: string
  givenName: string
  birthDate: string
  birthTime?: string | null
}

type SnapshotArgs = {
  hashedBirth: HashedBirth
  baziData: DerivedSnapshot
  forceFresh?: boolean
}

function normalizeZiWei(raw: unknown): ZiWeiSnapshot {
  const parsed = ZiWeiSnapshotSchema.parse(raw)
  return {
    ...parsed,
    weeklyTimeline: parsed.weeklyTimeline.map((entry) => ({
      ...entry,
      sourceAttribution:
        entry.sourceAttribution.length > 0
          ? entry.sourceAttribution.map((badge) => ({
              label: badge.label.trim(),
              source: badge.source,
            }))
          : [{ label: 'Zi Wei timing', source: 'ziwei' as const }],
    })),
  }
}

function buildSnapshotPrompt(args: SnapshotArgs): string {
  const hashedBirth = JSON.stringify(args.hashedBirth, null, 2)
  const anonymizedSnapshot = JSON.stringify(args.baziData, null, 2)
  return [
    'You are Sage, producing a Zi Wei Dou Shu summary.',
    'All inputs are already hashed. NEVER attempt to infer or request raw personal data.',
    '',
    'Return JSON matching this TypeScript type:',
    `{
  accuracy: 'full' | 'partial'
  pillars: Array<{ name: string; element: string; outlook: string }>
  keyPalaces: Array<{ palace: string; highlight: string; recommendation: string }>
  weeklyTimeline: Array<{
    weekOf: string
    theme: string
    focus: string
    action: string
    sourceAttribution: Array<{ label: string; source: 'ziwei' | 'bazi' | 'combined' }>
  }>
  provenance: { promptHash?: string; llmVersion?: string }
}`,
    '',
    'Guidelines:',
    '- Use the BaZi summary to ground tone and modifiers.',
    '- Every timeline entry must reference hashed focus only; label each attribution source.',
    '- Keep guidance specific, actionable, and respectful.',
    '',
    'Hashed birth metadata:',
    hashedBirth,
    '',
    'Derived BaZi snapshot (sanitised):',
    anonymizedSnapshot,
    '',
    'Respond with JSON only.',
  ].join('\n')
}

function buildSnapshotHash(userId: string, inputHash: string, baziData: DerivedSnapshot, ziweiData: ZiWeiSnapshot) {
  return hash(JSON.stringify({ userId, inputHash, baziData, ziweiData }))
}

function mergeProvenance(
  base: { promptHash?: string; llmVersion?: string; generatedAt?: number },
  generatedAt: number,
) {
  return {
    promptHash: base.promptHash,
    llmVersion: base.llmVersion ?? getGeminiModel(),
    generatedAt,
  }
}

export const generate = action({
  args: {
    hashedBirth: v.object({
      surname: v.string(),
      givenName: v.string(),
      birthDate: v.string(),
      birthTime: v.optional(v.string()),
    }),
    baziData: v.any(),
    forceFresh: v.optional(v.boolean()),
  },
  handler: async (ctx, rawArgs) => executeGenerate(ctx, rawArgs as SnapshotArgs),
})

type GenerateDeps = {
  requireUserId: () => Promise<string>
  ensureUser: (clerkId: string) => Promise<any>
  getSnapshotByInputHash: (userId: any, inputHash: string) => Promise<any | null>
  getSnapshotBySnapshotHash: (userId: any, snapshotHash: string) => Promise<any | null>
  insertSnapshot: (input: {
    userId: any
    inputHash: string
    snapshotHash: string
    hashedBirth: HashedBirth
    baziData: DerivedSnapshot
    ziweiData: ZiWeiSnapshot
    provenance: { promptHash?: string; llmVersion?: string; generatedAt?: number }
    createdAt: number
    updatedAt: number
  }) => Promise<void>
  updateSnapshot: (input: {
    id: any
    snapshotHash?: string
    inputHash?: string
    hashedBirth?: HashedBirth
    baziData?: DerivedSnapshot
    ziweiData?: ZiWeiSnapshot
    provenance?: { promptHash?: string; llmVersion?: string; generatedAt?: number }
    updatedAt?: number
  }) => Promise<void>
  now: () => number
}

function createDeps(ctx: ActionCtx): GenerateDeps {
  return {
    requireUserId: () => requireUserId(ctx),
    ensureUser: async (clerkId: string) =>
      (await ctx.runMutation(internal.internalUsers.ensureUserByClerkId, { clerkId })) as any,
    getSnapshotByInputHash: async (userId: any, inputHash: string) =>
      (await ctx.runQuery(internal.internalSnapshots._getByInputHash, {
        userId,
        inputHash,
      })) as any,
    getSnapshotBySnapshotHash: async (userId: any, snapshotHash: string) =>
      (await ctx.runQuery(internal.internalSnapshots._getBySnapshotHash, {
        userId,
        snapshotHash,
      })) as any,
    insertSnapshot: async (input) => {
      await ctx.runMutation(internal.internalSnapshots._insertSnapshot, input as any)
    },
    updateSnapshot: async (input) => {
      await ctx.runMutation(internal.internalSnapshots._updateSnapshot, input as any)
    },
    now: () => Date.now(),
  }
}

export async function executeGenerate(
  ctx: ActionCtx,
  args: SnapshotArgs,
  overrides: Partial<GenerateDeps> = {},
): Promise<{
  snapshotHash: string
  baziData: DerivedSnapshot
  ziweiData: ZiWeiSnapshot
  provenance: { promptHash?: string; llmVersion?: string; generatedAt: number }
}> {
  const deps = { ...createDeps(ctx), ...overrides } as GenerateDeps
  const clerkId = await deps.requireUserId()
  const user = await deps.ensureUser(clerkId)
  const userId = user._id
  const inputHash = hash(JSON.stringify(args.hashedBirth))

  let cached: any | null = null
  if (!args.forceFresh) {
    cached = await deps.getSnapshotByInputHash(userId, inputHash)
    if (cached) {
      const provenance = mergeProvenance(
        cached.provenance ?? {},
        cached.provenance?.generatedAt ?? cached.updatedAt ?? cached.createdAt ?? deps.now(),
      )
      return {
        snapshotHash: cached.snapshotHash,
        baziData: cached.baziData as DerivedSnapshot,
        ziweiData: cached.ziweiData as ZiWeiSnapshot,
        provenance,
      }
    }
  }

  const prompt = buildSnapshotPrompt(args)
  logLLMPrompt('Snapshot', { userId: String(userId), inputHash }, prompt)

  let llmOutput: unknown
  try {
    llmOutput = await callGeminiJSON(prompt)
    logLLMOutput('Snapshot', llmOutput)
  } catch (error) {
    logLLMError('Snapshot', error)
    throw error
  }

  const ziweiData = normalizeZiWei(llmOutput)
  const snapshotHash = buildSnapshotHash(String(userId), inputHash, args.baziData, ziweiData)
  const now = deps.now()
  const provenance = mergeProvenance(ziweiData.provenance ?? {}, now)

  const existingByHash = await deps.getSnapshotBySnapshotHash(userId, snapshotHash)

  if (existingByHash) {
    await deps.updateSnapshot({
      id: existingByHash._id,
      inputHash,
      hashedBirth: args.hashedBirth,
      baziData: args.baziData,
      ziweiData,
      provenance,
      updatedAt: now,
    })
  } else if (cached) {
    await deps.updateSnapshot({
      id: cached._id,
      snapshotHash,
      hashedBirth: args.hashedBirth,
      baziData: args.baziData,
      ziweiData,
      provenance,
      updatedAt: now,
    })
  } else {
    await deps.insertSnapshot({
      userId,
      inputHash,
      snapshotHash,
      hashedBirth: args.hashedBirth,
      baziData: args.baziData,
      ziweiData,
      provenance,
      createdAt: now,
      updatedAt: now,
    })
  }

  return {
    snapshotHash,
    baziData: args.baziData,
    ziweiData,
    provenance,
  }
}
