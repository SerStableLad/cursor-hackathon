import { v } from 'convex/values'
import { action } from './_generated/server'
import { requireUserId } from './authHelpers'
import { generateOverview } from '../src/lib/ai/overview'
import { callGeminiJSON, logLLMPrompt, logLLMOutput, logLLMError } from './llm'
import { internal } from './_generated/api'
import { createTelemetryEmitter, hash } from './utils'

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
    const telemetry = createTelemetryEmitter(
      (name, data) => console.log(`[telemetry] ${name}`, data),
      {
        scope: 'ai.overview',
        snapshotHash,
        userId: String(user._id ?? ''),
        forceFresh: Boolean(args.forceFresh),
      },
    )
    const fetchExisting = () =>
      ctx.runQuery(internal.internalOverviews._getOverviewBySnapshot, {
        userId: user._id,
        snapshotHash,
      })

    let existing: any = null
    if (!args.forceFresh) {
      existing = (await fetchExisting()) as any
      if (existing) {
        telemetry.event('ai.overview.cache.hit', {
          overviewId: String(existing._id ?? ''),
          createdAt: existing.createdAt ?? null,
        })
        return existing.overview
      }
      telemetry.event('ai.overview.cache.miss', { reason: 'missing' })
    } else {
      telemetry.event('ai.overview.cache.miss', { reason: 'force_fresh' })
    }

    const llm = async (prompt: string) => {
      try {
        logLLMPrompt('Overview', {}, prompt)
        const out = await callGeminiJSON(prompt)
        logLLMOutput('Overview', out)
        return out
      } catch (e) {
        logLLMError('Overview', e)
        telemetry.event('ai.overview.llm.error', {
          message: e instanceof Error ? e.message : String(e),
        })
        throw e
      }
    }

    telemetry.event('ai.overview.generate.start')
    const overview = await generateOverview({
      derivedSnapshot: args.derivedSnapshot,
      llm,
      telemetry,
    })

    // Upsert cache
    existing = existing ?? ((await fetchExisting()) as any)
    if (existing) {
      await ctx.runMutation(internal.internalOverviews._updateOverview, {
        id: existing._id,
        overview: overview as any,
      })
      telemetry.event('ai.overview.persist.update', { overviewId: String(existing._id ?? '') })
    } else {
      await ctx.runMutation(internal.internalOverviews._insertOverview, {
        userId: user._id,
        snapshotHash,
        overview: overview as any,
      })
      telemetry.event('ai.overview.persist.insert')
    }

    return overview
  },
})
