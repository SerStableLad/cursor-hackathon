import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import * as llm from '../llm'
import { hash } from '../utils'
import { executeGenerateNarrative, type GenerateNarrativeArgs } from '../aiRelationships'

const baseArgs: GenerateNarrativeArgs = {
  userId: 'users:test' as any,
  pairHash: 'pair-123',
  birthdateHash: 'birth-abc',
  relationType: 'romantic',
  name: 'Alya Chen',
  userSnapshot: {
    dayMaster: 'Jia',
    dominantPhases: ['wood'],
    supportPhases: ['fire'],
  } as any,
  contactSnapshot: {
    dayMaster: 'Yi',
    dominantPhases: ['earth'],
    supportPhases: ['metal'],
  } as any,
}

const llmResponse = {
  synergy: [
    {
      title: 'Aligned Ambition ',
      insight: ' Both of you rally around bold quests. ',
      action: 'Outline a shared milestone for the next 90 days.',
    },
  ],
  conflict: [
    {
      title: 'Rhythm Gaps',
      insight: 'One partner accelerates while the other needs reflection time.',
      action: 'Institute weekly pacing check-ins to surface any hesitation early.',
    },
  ],
  provenance: {
    generatedAt: 1_706_000_000_000,
    llmVersion: 'gemini-2.5-flash',
  },
}

describe('aiRelationships.generateNarrative action', () => {
  const originalModel = process.env.GEMINI_MODEL

  beforeEach(() => {
    vi.restoreAllMocks()
    process.env.GEMINI_MODEL = 'gemini-2.5-flash-test'
  })

  afterEach(() => {
    vi.restoreAllMocks()
    if (originalModel === undefined) {
      delete process.env.GEMINI_MODEL
    } else {
      process.env.GEMINI_MODEL = originalModel
    }
  })

  it('returns structured synergy/conflict sections and caches by pairHash', async () => {
    const callGeminiSpy = vi.spyOn(llm, 'callGeminiJSON').mockResolvedValue(llmResponse)
    const telemetry = vi.fn()
    const now = 1_706_000_100_000

    const first = await executeGenerateNarrative(baseArgs, {
      callGemini: (prompt) => llm.callGeminiJSON(prompt),
      emitTelemetry: telemetry,
      now: () => now,
    })

    expect(callGeminiSpy).toHaveBeenCalledTimes(1)
    expect(first.synergy).toHaveLength(1)
    expect(first.conflict).toHaveLength(1)
    expect(first.synergy[0]).toEqual({
      title: 'Aligned Ambition',
      insight: 'Both of you rally around bold quests.',
      action: 'Outline a shared milestone for the next 90 days.',
    })
    expect(first.conflict[0]).toEqual({
      title: 'Rhythm Gaps',
      insight: 'One partner accelerates while the other needs reflection time.',
      action: 'Institute weekly pacing check-ins to surface any hesitation early.',
    })

    const prompt = callGeminiSpy.mock.calls[0]?.[0]
    expect(typeof prompt).toBe('string')
    if (typeof prompt !== 'string') {
      throw new Error('Expected LLM prompt string')
    }
    expect(prompt).toContain('User BaZi profile:')
    expect(prompt).toContain('Partner BaZi profile:')
    expect(prompt).toContain('Relationship synthesis guidance:')
    expect(first.provenance.promptHash).toBe(hash(prompt))
    expect(first.provenance.prompt).toBe(prompt)
    expect(first.provenance.llmVersion).toBe('gemini-2.5-flash-test')
    expect(first.provenance.generatedAt).toBe(1_706_000_000_000)
    expect(first.provenance.cacheStatus).toBe('miss')

    expect(telemetry).toHaveBeenCalledWith('ai.relationships.generate.start', expect.any(Object))
    expect(telemetry).toHaveBeenCalledWith('ai.relationships.generate.success', expect.any(Object))

    callGeminiSpy.mockClear()
    telemetry.mockClear()

    const cached = await executeGenerateNarrative(
      { ...baseArgs, existingNarrative: first },
      {
        callGemini: (prompt) => llm.callGeminiJSON(prompt),
        emitTelemetry: telemetry,
        now: () => now + 5_000,
      },
    )

    expect(callGeminiSpy).not.toHaveBeenCalled()
    expect(cached.synergy).toEqual(first.synergy)
    expect(cached.conflict).toEqual(first.conflict)
    expect(cached.provenance.promptHash).toBe(first.provenance.promptHash)
    expect(cached.provenance.llmVersion).toBe(first.provenance.llmVersion)
    expect(cached.provenance.prompt).toBe(first.provenance.prompt)
    expect(cached.provenance.cacheStatus).toBe('hit')
    expect(telemetry).toHaveBeenCalledWith('ai.relationships.generate.cache.hit', expect.any(Object))
  })

  it('falls back to deterministic copy after retries fail', async () => {
    const callGeminiSpy = vi.spyOn(llm, 'callGeminiJSON').mockRejectedValue(new Error('boom'))
    const telemetry = vi.fn()
    const wait = vi.fn().mockResolvedValue(undefined)

    const result = await executeGenerateNarrative(baseArgs, {
      callGemini: (prompt) => llm.callGeminiJSON(prompt),
      emitTelemetry: telemetry,
      sleep: wait,
      now: () => 1_706_000_200_000,
    })

    expect(callGeminiSpy).toHaveBeenCalled()
    expect(wait).toHaveBeenCalled()
    expect(result.synergy).not.toHaveLength(0)
    expect(result.conflict).not.toHaveLength(0)
    expect(result.synergy[0].title).toBe('Element Harmony')
    expect(result.synergy[0].insight).toContain('Day Master')
    expect(result.synergy[0].action).toContain('ritual')
    expect(result.conflict[0].title).toBe('Communication Cadence')
    expect(result.conflict[0].action).toContain('ritual')
    expect(result.provenance.llmVersion).toBe('fallback-template')
    expect(result.provenance.cacheStatus).toBe('fallback')
    expect(typeof result.provenance.prompt).toBe('string')

    expect(telemetry).toHaveBeenCalledWith('ai.relationships.generate.failure', expect.objectContaining({ attempt: 0 }))
    expect(telemetry).toHaveBeenCalledWith('ai.relationships.generate.fallback', expect.any(Object))
  })
})
