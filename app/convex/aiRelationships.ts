import { v } from 'convex/values'
import { action } from './_generated/server'
import type { Id } from './_generated/dataModel'
import { requireUserId } from './authHelpers'
import { callGeminiJSON, logLLMError, logLLMOutput, logLLMPrompt, GeminiOverloadedError, getGeminiModel } from './llm'
import { createTelemetryEmitter, hash } from './utils'
import type { CompatibilityNarrative, RelationshipContact } from './relationships'
import type { DerivedSnapshot } from '../src/lib/zod-schemas/derived'

const MAX_GENERATIONS_PER_HOUR = 5
const generationLog = new Map<string, number[]>()

export type NarrativeSection = {
  title: string
  insight: string
  action: string
}

export type GenerateNarrativeArgs = {
  userId: Id<'users'>
  pairHash: string
  birthdateHash: string
  relationType: string
  name: string
  userSnapshot?: DerivedSnapshot | null
  contactSnapshot?: DerivedSnapshot | null
  contact?: RelationshipContact | null
  existingNarrative?: CompatibilityNarrative | null
  forceFresh?: boolean
  rateLimitKey?: string
}

type GenerateNarrativeDeps = {
  callGemini: (prompt: string) => Promise<unknown>
  emitTelemetry: (name: string, payload: Record<string, unknown>) => void
  now: () => number
  sleep: (ms: number) => Promise<void>
}

const defaultDeps: GenerateNarrativeDeps = {
  callGemini: (prompt) => callGeminiJSON(prompt),
  emitTelemetry: (name, payload) => {
    console.log(`[telemetry] ${name}`, payload)
  },
  now: () => Date.now(),
  sleep: async (ms) => {
    return await new Promise((resolve) => setTimeout(resolve, ms))
  },
}

const ELEMENT_KEYS = ['wood', 'fire', 'earth', 'metal', 'water'] as const

type SnapshotDetails = {
  dayMaster: string | null
  elementScores: Record<string, number> | null
  dominant: string[]
  lacking: string[]
  strongestElement: string | null
  weakestElement: string | null
  pillars: Record<string, string> | null
}

function extractSnapshotDetails(snapshot: DerivedSnapshot | null | undefined): SnapshotDetails {
  if (!snapshot || typeof snapshot !== 'object') {
    return {
      dayMaster: null,
      elementScores: null,
      dominant: [],
      lacking: [],
      strongestElement: null,
      weakestElement: null,
      pillars: null,
    }
  }

  const record = snapshot as Record<string, unknown>

  const elementScores = normalizeElementScores(record.elementScores)
  const dominant = normalizeStringArray(
    (isRecord(record.imbalanceSummary) ? record.imbalanceSummary.dominant : null) ?? null,
  )
  const lacking = normalizeStringArray(
    (isRecord(record.imbalanceSummary) ? record.imbalanceSummary.lacking : null) ?? null,
  )

  let strongestElement: string | null = null
  let weakestElement: string | null = null
  if (elementScores) {
    const sorted = Object.entries(elementScores).sort((a, b) => b[1] - a[1])
    strongestElement = sorted[0]?.[0] ?? null
    weakestElement = sorted[sorted.length - 1]?.[0] ?? null
  }

  const pillars = extractPillars(record.pillars)

  return {
    dayMaster: typeof record.dayMaster === 'string' ? record.dayMaster : null,
    elementScores,
    dominant,
    lacking,
    strongestElement,
    weakestElement,
    pillars,
  }
}

function normalizeElementScores(value: unknown): Record<string, number> | null {
  if (!isRecord(value)) return null
  const scores: Record<string, number> = {}
  for (const key of ELEMENT_KEYS) {
    const raw = (value as Record<string, unknown>)[key]
    const num = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN
    if (Number.isFinite(num)) {
      scores[key] = num
    }
  }
  return Object.keys(scores).length ? scores : null
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const result: string[] = []
  for (const entry of value) {
    if (typeof entry === 'string' && entry.trim()) {
      result.push(entry.trim())
    }
  }
  return result
}

function extractPillars(value: unknown): Record<string, string> | null {
  if (!isRecord(value)) return null
  const result: Record<string, string> = {}
  for (const key of ['year', 'month', 'day', 'hour'] as const) {
    const pillar = (value as Record<string, unknown>)[key]
    if (isRecord(pillar)) {
      const stem = typeof pillar.stem === 'string' ? pillar.stem : null
      const branch = typeof pillar.branch === 'string' ? pillar.branch : null
      const combined = [stem, branch].filter(Boolean).join('-')
      if (combined) {
        result[key] = combined
      }
    }
  }
  return Object.keys(result).length ? result : null
}

function formatElementScores(scores: Record<string, number> | null): string | null {
  if (!scores) return null
  const parts = ELEMENT_KEYS.map((key) => (key in scores ? `${key}=${scores[key]}` : null)).filter(Boolean)
  return parts.length ? parts.join(', ') : null
}

function describeSnapshotSection(label: string, snapshot: DerivedSnapshot | null | undefined): string {
  const details = extractSnapshotDetails(snapshot)
  if (!snapshot || typeof snapshot !== 'object') {
    return `${label} BaZi snapshot unavailable – infer balanced guidance from general relationship principles.`
  }

  const lines: string[] = []
  lines.push(`${label} BaZi profile:`)
  if (details.dayMaster) {
    lines.push(`- Day Master: ${details.dayMaster}`)
  }
  if (details.pillars) {
    const entries = Object.entries(details.pillars)
    for (const [pillarKey, display] of entries) {
      lines.push(`- ${capitalize(pillarKey)} Pillar: ${display}`)
    }
  }
  const elementSummary = formatElementScores(details.elementScores)
  if (elementSummary) {
    lines.push(`- Element scores: ${elementSummary}`)
  }
  if (details.dominant.length) {
    lines.push(`- Dominant elements: ${details.dominant.join(', ')}`)
  }
  if (details.lacking.length) {
    lines.push(`- Lacking elements: ${details.lacking.join(', ')}`)
  }
  if (!details.dominant.length && !details.lacking.length && !elementSummary) {
    lines.push('- Element balance data unavailable; emphasise communication scaffolding.')
  }
  return lines.join('\n')
}

function buildInterplayGuidance(
  userSnapshot: DerivedSnapshot | null | undefined,
  contactSnapshot: DerivedSnapshot | null | undefined,
): string {
  const user = extractSnapshotDetails(userSnapshot)
  const contact = extractSnapshotDetails(contactSnapshot)
  const commonStrength = user.dominant.find((element) => contact.dominant.includes(element)) ?? user.strongestElement
  const sharedLacking = user.lacking.find((element) => contact.lacking.includes(element))
  const balancingFocus = sharedLacking ?? user.lacking[0] ?? contact.lacking[0] ?? contact.weakestElement ?? user.weakestElement

  const lines: string[] = []
  lines.push('Relationship synthesis guidance:')
  if (commonStrength) {
    lines.push(`- Shared strength: ${capitalize(commonStrength)} element. Celebrate activities that express this energy together.`)
  } else {
    lines.push('- Shared strength unclear; surface bright spots from recent collaboration.')
  }
  if (balancingFocus) {
    lines.push(
      `- Balancing focus: ${capitalize(
        balancingFocus,
      )} element. Offer practical suggestions to consciously cultivate this energy for both individuals.`,
    )
  } else {
    lines.push('- Balancing focus: invite steady communication rituals when element data is missing.')
  }
  lines.push('- Tie each synergy/conflict insight to how elemental dynamics reinforce or challenge the relationship.')
  return lines.join('\n')
}

function capitalize(value: string | null | undefined): string {
  if (!value) return ''
  return value.charAt(0).toUpperCase() + value.slice(1)
}

type ElementMode = 'strength' | 'balance'

const ELEMENT_ACTIONS: Record<ElementMode, Record<string, string>> = {
  strength: {
    wood: 'Plan a shared vision or nature ritual to stretch into new growth together.',
    fire: 'Host a warm gathering or creative night to channel Fire momentum as a team.',
    earth: 'Anchor routines around meals or grounding practices that reinforce stability.',
    metal: 'Co-create a refined system or ritual that clarifies expectations and shared standards.',
    water: 'Hold a reflective conversation in a calm setting to deepen emotional flow.',
  },
  balance: {
    wood: 'Introduce plants, journaling, or mentorship to invite fresh Wood energy where it is thin.',
    fire: 'Schedule joyful movement or energising social time to spark Fire when moods dip.',
    earth: 'Rebuild simple rituals—shared meals, tidying, mutual care—to steady Earth foundations.',
    metal: 'Declutter shared spaces and set gentle boundaries to restore Metal clarity.',
    water: 'Protect quiet evenings, deep listening, or rest to replenish Water resilience.',
  },
}

function actionForElement(element: string | null, mode: ElementMode): string {
  if (!element) {
    return mode === 'strength'
      ? 'Name one weekly ritual that highlights what already works between you.'
      : 'Co-design a grounding check-in ritual to surface concerns early.'
  }
  const lower = element.toLowerCase()
  return ELEMENT_ACTIONS[mode][lower] ?? ELEMENT_ACTIONS[mode].earth
}

function buildFallbackInsight(
  user: SnapshotDetails,
  contact: SnapshotDetails,
  partnerName: string,
): { synergy: NarrativeSection; conflict: NarrativeSection } {
  const sharedElement =
    user.dominant.find((element) => contact.dominant.includes(element)) ?? user.strongestElement ?? contact.strongestElement
  const balanceElement =
    user.lacking.find((element) => contact.dominant.includes(element)) ??
    contact.lacking.find((element) => user.dominant.includes(element)) ??
    user.lacking[0] ??
    contact.lacking[0] ??
    (user.weakestElement === sharedElement ? contact.weakestElement : user.weakestElement)

  const synergyTitle = sharedElement ? `${capitalize(sharedElement)} Resonance` : 'Element Harmony'
  const conflictTitle = balanceElement ? `${capitalize(balanceElement)} Rebalance` : 'Communication Cadence'

  const userMaster = user.dayMaster ? `${user.dayMaster} Day Master` : 'your core energy'
  const contactMaster = contact.dayMaster ? `${contact.dayMaster} Day Master` : 'their rhythm'
  const elementLine = sharedElement
    ? `You both lean toward ${sharedElement} patterns, so highlight projects that celebrate that element's gifts.`
    : 'Notice moments where your natural pacing already clicks and amplify them.'
  const balanceLine = balanceElement
    ? `${capitalize(balanceElement)} energy needs tending—frame conflict insights around how to invite more of it without blame.`
    : 'When tensions rise, slow the tempo and check that both voices feel met.'

  const displayName = partnerName || 'this connection'
  return {
    synergy: {
      title: synergyTitle,
      insight: `Blend ${userMaster} with ${contactMaster} by naming how your innate strengths intersect with ${displayName}. ${elementLine}`,
      action: actionForElement(sharedElement ?? null, 'strength'),
    },
    conflict: {
      title: conflictTitle,
      insight: balanceLine,
      action: actionForElement(balanceElement ?? null, 'balance'),
    },
  }
}

export async function executeGenerateNarrative(
  args: GenerateNarrativeArgs,
  overrides: Partial<GenerateNarrativeDeps> = {},
): Promise<CompatibilityNarrative> {
  const deps: GenerateNarrativeDeps = { ...defaultDeps, ...overrides }
  const rateLimitKey = args.rateLimitKey ?? String(args.userId)
  const telemetry = createTelemetryEmitter(deps.emitTelemetry, {
    scope: 'ai.relationships',
    userId: String(args.userId),
    pairHash: args.pairHash,
    relationType: args.relationType,
    forceFresh: Boolean(args.forceFresh),
  })

  const existing = args.existingNarrative ?? null
  if (existing && !args.forceFresh) {
    telemetry.event('ai.relationships.generate.cache.hit', {
      promptHash: existing.provenance?.promptHash ?? null,
    })
    return {
      synergy: existing.synergy.map((item) => ({ ...item })),
      conflict: existing.conflict.map((item) => ({ ...item })),
      provenance: {
        ...existing.provenance,
        cacheStatus: 'hit',
      },
    }
  }

  telemetry.event('ai.relationships.generate.cache.miss', {
    reason: existing ? 'force_fresh' : 'missing',
  })

  const now = deps.now()
  const hourAgo = now - 60 * 60 * 1000
  const userKey = rateLimitKey
  const recent = (generationLog.get(userKey) ?? []).filter((ts) => ts >= hourAgo)
  if (recent.length >= MAX_GENERATIONS_PER_HOUR) {
    telemetry.event('ai.relationships.generate.rate_limited', { recent: recent.length })
    throw new Error('Rate limit: Too many compatibility requests this hour, please try again soon.')
  }
  recent.push(now)
  generationLog.set(userKey, recent)

  const llmVersion = getGeminiModel()
  const prompt = buildPrompt(args)
  const promptHash = hash(prompt)

  telemetry.event('ai.relationships.generate.start', { promptHash })

  let lastError: unknown = null
  const maxAttempts = 3

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      logLLMPrompt('Relationships', { pairHash: args.pairHash, attempt }, prompt)
      const raw = await deps.callGemini(prompt)
      logLLMOutput('Relationships', raw)
      const parsed = normalizeResponse(raw, args, { promptHash, llmVersion, now, prompt })
      telemetry.event('ai.relationships.generate.success', { attempt })
      return parsed
    } catch (err) {
      logLLMError('Relationships', err)
      lastError = err
      const message = err instanceof Error ? err.message : String(err)
      telemetry.event('ai.relationships.generate.failure', { attempt, message })
      if (err instanceof GeminiOverloadedError) {
        throw new Error('Sage is weaving many relationship stories right now. Please try again shortly.')
      }
      if (attempt === maxAttempts - 1) {
        break
      }
      const delay = 75 * Math.pow(2, attempt)
      await deps.sleep(delay)
    }
  }

  telemetry.event('ai.relationships.generate.fallback', {
    lastError: lastError instanceof Error ? lastError.message : String(lastError ?? ''),
  })
  return fallbackNarrative(args, { now, promptHash: `fallback|${args.pairHash}`, prompt })
}

function buildPrompt(args: GenerateNarrativeArgs): string {
  const base = {
    relationType: args.relationType,
    pairHash: args.pairHash,
    birthdateHash: args.birthdateHash,
    contact: sanitizeContact(args.contact ?? undefined),
  }
  const userSnapshot = safeSnapshotSummary(args.userSnapshot)
  const contactSnapshot = safeSnapshotSummary(args.contactSnapshot)
  const userSection = describeSnapshotSection('User', args.userSnapshot)
  const contactSection = describeSnapshotSection('Partner', args.contactSnapshot)
  const interplay = buildInterplayGuidance(args.userSnapshot ?? null, args.contactSnapshot ?? null)

  return [
    'Return strict JSON with structure {"synergy":[],"conflict":[],"provenance":{"generatedAt":number}}.',
    'Each item inside synergy/conflict must contain EXACT keys {"title","insight","action"}.',
    'Focus on practical tone. No scores, no astrology jargon, no deterministic predictions. Avoid medical or financial advice.',
    `Primary relationship context: ${JSON.stringify(base)}`,
    userSection,
    contactSection,
    interplay,
    `User snapshot JSON summary: ${JSON.stringify(userSnapshot)}`,
    `Partner snapshot JSON summary: ${JSON.stringify(contactSnapshot)}`,
    `Names: user hash=${args.userId}, partner="${sanitizeName(args.name)}" (hash=${args.birthdateHash}).`,
    'Ensure synergy highlights how BaZi strengths complement, conflict covers balancing actions.',
    'If any BaZi field is missing, lean on communication frameworks and gentle inference with clear caveats.',
  ].join('\n')
}

function sanitizeName(name: string): string {
  return name.trim().slice(0, 60)
}

function safeSnapshotSummary(snapshot: DerivedSnapshot | null | undefined) {
  if (!snapshot || typeof snapshot !== 'object') return null
  const summary: Record<string, unknown> = {}
  const record = snapshot as Record<string, unknown>
  if (typeof record.dayMaster === 'string') {
    summary.dayMaster = record.dayMaster
  }
  const pillars = extractPillars(record.pillars)
  if (pillars) {
    summary.pillars = pillars
  }
  const elementScores = normalizeElementScores(record.elementScores)
  if (elementScores) {
    summary.elementScores = elementScores
  }
  if (isRecord(record.imbalanceSummary)) {
    const dominant = normalizeStringArray(record.imbalanceSummary.dominant)
    const lacking = normalizeStringArray(record.imbalanceSummary.lacking)
    summary.imbalanceSummary = {
      dominant,
      lacking,
    }
  }
  if (isRecord(record.nameAnalysis) && isRecord((record.nameAnalysis as Record<string, unknown>).elementFromGrids)) {
    summary.nameElements = normalizeElementScores(
      (record.nameAnalysis as Record<string, unknown>).elementFromGrids,
    )
  }
  if (typeof record.accuracy === 'string') {
    summary.accuracy = record.accuracy
  }
  return summary
}

function sanitizeContact(contact?: RelationshipContact) {
  if (!contact) return undefined
  const cleaned: RelationshipContact = {}
  if (contact.email) cleaned.email = contact.email
  if (contact.phone) cleaned.phone = contact.phone
  if (typeof contact.inviteOptIn === 'boolean') cleaned.inviteOptIn = contact.inviteOptIn
  if (contact.note) cleaned.note = contact.note
  return cleaned
}

type LLMRecord = Record<string, unknown>

function normalizeResponse(
  raw: unknown,
  args: GenerateNarrativeArgs,
  meta: { promptHash: string; llmVersion: string; now: number; prompt: string },
): CompatibilityNarrative {
  const data = typeof raw === 'string' ? safeParseJSON(raw) : raw
  const record = isRecord(data) ? data : {}
  const synergy = normalizeSectionArray(record.synergy, args, 'synergy')
  const conflict = normalizeSectionArray(record.conflict, args, 'conflict')
  const provenance = isRecord(record.provenance) ? record.provenance : {}
  const generatedAt = normalizeNumber(provenance.generatedAt) ?? meta.now
  const llmVersion = meta.llmVersion

  return {
    synergy,
    conflict,
    provenance: {
      prompt: meta.prompt,
      promptHash: meta.promptHash,
      llmVersion,
      generatedAt,
      cacheStatus: 'miss',
    },
  }
}

function normalizeSectionArray(value: unknown, args: GenerateNarrativeArgs, kind: 'synergy' | 'conflict'): NarrativeSection[] {
  const rows: unknown[] = Array.isArray(value)
    ? value
    : isRecord(value) && Array.isArray((value as LLMRecord).items)
      ? ((value as LLMRecord).items as unknown[])
      : []
  const sanitized = rows
    .map((row) => sanitizeSection(row))
    .filter((item): item is NarrativeSection => item !== null)
  if (sanitized.length > 0) {
    return sanitized.slice(0, 4)
  }
  const userDetails = extractSnapshotDetails(args.userSnapshot ?? null)
  const contactDetails = extractSnapshotDetails(args.contactSnapshot ?? null)
  const fallback = buildFallbackInsight(userDetails, contactDetails, sanitizeName(args.name))
  return kind === 'synergy' ? [fallback.synergy] : [fallback.conflict]
}

function sanitizeSection(input: unknown): NarrativeSection | null {
  if (!isRecord(input)) return null
  const title = pickString(input, ['title', 'headline', 'name', 'theme'])
  const insight = pickString(input, ['insight', 'summary', 'explanation', 'guidance'])
  const action = pickString(input, ['action', 'nextStep', 'recommendation', 'practice'])
  if (!title && !insight && !action) return null
  return {
    title: title ?? 'Shared Focus',
    insight: insight ?? 'Lean into the values you reinforce for each other.',
    action: action ?? 'Name one intention you can pursue together this week.',
  }
}

function pickString(record: LLMRecord, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) {
      return value.trim()
    }
  }
  return undefined
}

function fallbackNarrative(
  args: GenerateNarrativeArgs,
  meta: { promptHash: string; now: number; prompt?: string },
): CompatibilityNarrative {
  const userDetails = extractSnapshotDetails(args.userSnapshot ?? null)
  const contactDetails = extractSnapshotDetails(args.contactSnapshot ?? null)
  const { synergy, conflict } = buildFallbackInsight(userDetails, contactDetails, sanitizeName(args.name))

  return {
    synergy: [synergy],
    conflict: [conflict],
    provenance: {
      ...(meta.prompt ? { prompt: meta.prompt } : {}),
      promptHash: hash(meta.promptHash),
      llmVersion: 'fallback-template',
      generatedAt: meta.now,
      cacheStatus: 'fallback',
    },
  }
}

function safeParseJSON(input: string): unknown {
  try {
    return JSON.parse(input)
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is LLMRecord {
  return typeof value === 'object' && value !== null
}

function normalizeNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const num = Number(value)
    if (Number.isFinite(num)) return num
  }
  return null
}

export const generateNarrative = action({
  args: {
    userId: v.string(),
    pairHash: v.string(),
    birthdateHash: v.string(),
    relationType: v.string(),
    name: v.string(),
    userSnapshot: v.optional(v.any()),
    contactSnapshot: v.optional(v.any()),
    contact: v.optional(
      v.object({
        email: v.optional(v.string()),
        phone: v.optional(v.string()),
        inviteOptIn: v.optional(v.boolean()),
        note: v.optional(v.string()),
      }),
    ),
    existingNarrative: v.optional(v.any()),
    forceFresh: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const identityId = await requireUserId(ctx)
    return await executeGenerateNarrative({
      userId: args.userId as Id<'users'>,
      pairHash: args.pairHash,
      birthdateHash: args.birthdateHash,
      relationType: args.relationType,
      name: args.name,
      userSnapshot: (args.userSnapshot ?? null) as DerivedSnapshot | null,
      contactSnapshot: (args.contactSnapshot ?? null) as DerivedSnapshot | null,
      contact: (args.contact ?? null) as RelationshipContact | null,
      existingNarrative: (args.existingNarrative ?? null) as CompatibilityNarrative | null,
      forceFresh: Boolean(args.forceFresh),
      rateLimitKey: identityId,
    })
  },
})
