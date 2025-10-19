import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createCtx } from '../../src/__tests__/convex-harness'
import { normalizeDate, hash } from '../utils'
import { upsertImpl, listImpl, removeImpl } from '../relationships'

const baseArgs = {
  name: 'Alya Chen',
  birthdate: '1990-01-02',
  relationType: 'romantic',
  contact: {
    email: 'alya@example.com',
  },
}

const narrative = {
  synergy: [
    {
      title: 'Adventure Flow',
      insight: 'Shared appetite for discovering new cities and experiences.',
      action: 'Anchor one quarterly trip together to stay aligned.',
    },
  ],
  conflict: [
    {
      title: 'Pace Differences',
      insight: 'One partner accelerates decisions faster than the other.',
      action: 'Schedule weekly syncs to surface any emotional drag.',
    },
  ],
  provenance: {
    prompt: 'Prompt v1',
    promptHash: 'prompt-hash-1',
    llmVersion: 'gemini-2.5-flash',
    generatedAt: 1_706_000_000_000,
  },
}

describe('api.relationships.upsert mutation', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('hashes birthdates into pairHash and updates narrative atomically', async () => {
    const ctx = createCtx('clerk-user-1')
    const generateNarrative = vi.fn().mockResolvedValue(narrative)
    const now = 1_706_000_100_000

    const id = await upsertImpl(
      ctx as any,
      { ...baseArgs },
      {
        generateNarrative,
        now: () => now,
      },
    )

    expect(id).toBeTruthy()
    expect(generateNarrative).toHaveBeenCalledTimes(1)

    const stored = await ctx.db
      .query('relationships')
      .withIndex('by_user_pairHash', (q: any) => q.eq('userId', `users:1`).eq('pairHash', hash(`users:1|${normalizeDate(baseArgs.birthdate)}|${baseArgs.relationType}`)))
      .unique()

    expect(stored?._id).toBe(id)
    expect(stored?.name).toBe(baseArgs.name)
    expect(stored?.birthdateHash).toBe(hash(`users:1|${normalizeDate(baseArgs.birthdate)}`))
    expect(stored?.pairHash).toBe(hash(`users:1|${normalizeDate(baseArgs.birthdate)}|${baseArgs.relationType}`))
    expect(stored?.compatibilityNarrative).toEqual(narrative)
    expect(stored?.prompt).toBe('Prompt v1')
    expect(stored?.promptHash).toBe(narrative.provenance.promptHash)
    expect(stored?.llmVersion).toBe(narrative.provenance.llmVersion)
    expect(stored?.createdAt).toBe(now)
    expect(stored?.updatedAt).toBe(now)

    // Update existing relationship should reuse same document and refresh narrative atomically
    const updatedNarrative = {
      ...narrative,
      synergy: [
        {
          title: 'Loyalty Core',
          insight: 'Each partner defends shared goals fiercely.',
          action: 'Honor monthly rituals to celebrate progress.',
        },
      ],
      provenance: {
        ...narrative.provenance,
        prompt: 'Updated Prompt',
        promptHash: 'prompt-hash-2',
        generatedAt: 1_706_000_200_000,
      },
    }

    generateNarrative.mockResolvedValueOnce(updatedNarrative)

    const newId = await upsertImpl(
      ctx as any,
      {
        ...baseArgs,
        name: 'Alya Chen-Lovell',
      },
      {
        generateNarrative,
        now: () => now + 5_000,
      },
    )

    expect(newId).toBe(id)
    const afterUpdate = await ctx.db
      .query('relationships')
      .withIndex('by_user_pairHash', (q: any) => q.eq('userId', `users:1`).eq('pairHash', hash(`users:1|${normalizeDate(baseArgs.birthdate)}|${baseArgs.relationType}`)))
      .unique()

    expect(afterUpdate?._id).toBe(id)
    expect(afterUpdate?.name).toBe('Alya Chen-Lovell')
    expect(afterUpdate?.compatibilityNarrative).toEqual(updatedNarrative)
    expect(afterUpdate?.prompt).toBe('Updated Prompt')
    expect(afterUpdate?.promptHash).toBe(updatedNarrative.provenance.promptHash)
    expect(afterUpdate?.llmVersion).toBe(updatedNarrative.provenance.llmVersion)
    expect(afterUpdate?.updatedAt).toBe(now + 5_000)
  })

  it('enforces a hard cap of 20 relationships per user', async () => {
    const ctx = createCtx('clerk-user-cap')
    const generateNarrative = vi.fn().mockResolvedValue(narrative)

    for (let i = 0; i < 20; i++) {
      const birthdate = `199${(i % 10)}-02-${String(10 + i).padStart(2, '0')}`
      await upsertImpl(
        ctx as any,
        {
          name: `Person ${i}`,
          birthdate,
          relationType: i % 2 === 0 ? 'family' : 'friend',
        } as any,
        {
          generateNarrative,
          now: () => 1_706_100_000_000 + i,
        },
      )
    }

    await expect(
      upsertImpl(
        ctx as any,
        {
          name: 'Overflow Person',
          birthdate: '1999-05-05',
          relationType: 'friend',
        } as any,
        {
          generateNarrative,
          now: () => 1_706_200_000_000,
        },
      ),
    ).rejects.toThrow('Relationship cap reached (20 people). Remove someone to add a new connection.')

    expect(generateNarrative).toHaveBeenCalledTimes(20)
    const stored = await ctx.db.query('relationships').take(25)
    expect(stored).toHaveLength(20)
  })

  it('lists and removes relationships scoped to the current user', async () => {
    const ctx = createCtx('clerk-user-list')
    const generateNarrative = vi.fn().mockResolvedValue(narrative)

    const id = await upsertImpl(
      ctx as any,
      {
        name: 'River Tao',
        birthdate: '1995-04-12',
        relationType: 'friend',
      } as any,
      {
        generateNarrative,
        now: () => 1_706_300_000_000,
      },
    )

    const listed = await listImpl(ctx as any)
    expect(listed).toHaveLength(1)
    expect(listed[0]?._id).toBe(id)
    expect(listed[0]?.name).toBe('River Tao')

    await removeImpl(ctx as any, { id: id as string })
    const afterRemove = await listImpl(ctx as any)
    expect(afterRemove).toHaveLength(0)
  })
})
