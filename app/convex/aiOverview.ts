import { v } from 'convex/values'
import { action } from './_generated/server'
import { requireUserId } from './authHelpers'
import { generateOverview } from '../src/lib/ai/overview'
import { callGeminiJSON, logLLMPrompt, logLLMOutput, logLLMError } from './llm'
import { internal } from './_generated/api'

function hash(input: string): string {
  let h = 0
  for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) | 0
  return `${h >>> 0}`
}

export const generate = action({
  args: {
    derivedSnapshot: v.any(),
    forceFresh: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<any> => {
    // Ensure authenticated user for server-only LLM calls
    const clerkId = await requireUserId(ctx)
    let user = (await ctx.runQuery(internal.internalForecast._getUserByClerkId, { clerkId })) as any
    if (!user) {
      user = (await ctx.runMutation(internal.internalUsers.ensureUserByClerkId, { clerkId })) as any
    }

    // Permanent cache per snapshot hash
    const snapshotHash = hash(JSON.stringify(args.derivedSnapshot || {}))
    const fetchExisting = () =>
      ctx.runQuery(internal.internalOverviews._getOverviewBySnapshot, {
        userId: user._id,
        snapshotHash,
      })

    let existing: any = null
    if (!args.forceFresh) {
      existing = (await fetchExisting()) as any
      if (existing) return existing.overview
    }

    const llm = async (prompt: string) => {
      try {
        logLLMPrompt('Overview', {}, prompt)
        const out = await callGeminiJSON(prompt)
        logLLMOutput('Overview', out)
        return out
      } catch (e) {
        logLLMError('Overview', e)
        throw e
      }
    }

    const overview = await generateOverview({
      derivedSnapshot: args.derivedSnapshot,
      llm,
      telemetry: { event: (name, data) => console.log(`[telemetry] ${name}`, data) },
    })

    // Upsert cache
    existing = existing ?? ((await fetchExisting()) as any)
    if (existing) {
      await ctx.runMutation(internal.internalOverviews._updateOverview, {
        id: existing._id,
        overview: overview as any,
      })
    } else {
      await ctx.runMutation(internal.internalOverviews._insertOverview, {
        userId: user._id,
        snapshotHash,
        overview: overview as any,
      })
    }

    return overview
  },
})
