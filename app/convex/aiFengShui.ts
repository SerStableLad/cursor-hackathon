import { v } from 'convex/values'
import { action } from './_generated/server'
import { requireUserId } from './authHelpers'
import { generateFengShui } from '../src/lib/ai/fengshui'
import { Room } from '../src/lib/zod-schemas/fengshui'
import { internal } from './_generated/api'
import { callGeminiJSON, logLLMPrompt, logLLMOutput, logLLMError } from './llm'

export const generate = action({
  args: {
    areas: v.array(v.union(v.literal('bedroom'), v.literal('entrance'), v.literal('study'), v.literal('living'), v.literal('workstation'))),
    inputs: v.optional(v.any()),
    derivedSnapshot: v.any(),
    forceFresh: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<any> => {
    const clerkId = await requireUserId(ctx)
    let user = (await ctx.runQuery(internal.internalFengShui._getUserByClerkId, { clerkId })) as any
    if (!user) {
      user = (await ctx.runMutation(internal.internalUsers.ensureUserByClerkId, { clerkId })) as any
    }

    // Permanent cache by selected areas (stable key)
    const areasKey = args.areas.slice().sort().join('|')
    const fetchExisting = () =>
      ctx.runQuery(internal.internalFengShui._getFengByAreasKey, {
        userId: user._id,
        areasKey,
      })

    let existing: any = null
    if (!args.forceFresh) {
      existing = (await fetchExisting()) as any
      if (existing) return { recos: existing.recos }
    }

    // Rate limit: max 5 per hour per user
    const oneHourAgo = Date.now() - 60 * 60 * 1000
    const recent = ((await ctx.runQuery(internal.internalFengShui._listFengByUser, { userId: user._id })) as any[]).filter((d: any) => (d.createdAt ?? 0) >= oneHourAgo)
    if (recent.length >= 5) throw new Error('Rate limit: Too many feng shui requests, please try later')

    const llm = async (prompt: string) => {
      try {
        logLLMPrompt('FengShui', { areas: args.areas.join(',') }, prompt)
        const out = await callGeminiJSON(prompt)
        logLLMOutput('FengShui', out)
        return out
      } catch (e) {
        logLLMError('FengShui', e)
        throw e
      }
    }
    const result = await generateFengShui({
      derivedSnapshot: args.derivedSnapshot,
      areas: args.areas as any as typeof Room._type[],
      inputs: args.inputs ?? {},
      llm,
      telemetry: { event: (name, data) => console.log(`[telemetry] ${name}`, data) },
    })

    // Upsert cache by areasKey
    existing = existing ?? ((await fetchExisting()) as any)
    if (existing) {
      await ctx.runMutation(internal.internalFengShui._updateFeng, {
        id: existing._id,
        recos: result.recos as any,
      })
    } else {
      await ctx.runMutation(internal.internalFengShui._insertFeng, {
        userId: user._id,
        locationType: (args.areas[0] ?? 'living') as any,
        areasKey,
        recos: result.recos as any,
      })
    }

    return result
  },
})

// Internal helpers moved to convex/internalFengShui.ts to avoid circular type refs
