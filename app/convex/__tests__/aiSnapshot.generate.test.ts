import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { executeGenerate } from '../aiSnapshot'
import { createCtx } from '../../src/__tests__/convex-harness'
import * as llm from '../llm'
import { hash } from '../utils'

const mockZiWei = {
  accuracy: 'full' as const,
  pillars: [
    { name: 'Destiny', element: 'Wood', outlook: 'Year of steady cultivation.' },
    { name: 'Career', element: 'Fire', outlook: 'Momentum builds with steady collaborations.' },
  ],
  keyPalaces: [
    {
      palace: 'Career Palace',
      highlight: 'Influential mentors notice your diligence.',
      recommendation: 'Document each milestone to amplify your visibility.',
    },
    {
      palace: 'Wealth Palace',
      highlight: 'Cashflow steadies through reliable partners.',
      recommendation: 'Reinvest a portion into skills that compound over time.',
    },
  ],
  weeklyTimeline: [
    {
      weekOf: '2025-01-06',
      theme: 'Lay intentional foundations.',
      focus: 'Clarify your core priorities.',
      action: 'Block two hours to design supportive routines.',
      sourceAttribution: [
        { label: 'Zi Wei timing', source: 'ziwei' as const },
        { label: 'BaZi strengths', source: 'bazi' as const },
      ],
    },
    {
      weekOf: '2025-01-13',
      theme: 'Collaborative expansion.',
      focus: 'Invite trusted allies into your plans.',
      action: 'Host a strategy session with one collaborator.',
      sourceAttribution: [{ label: 'Zi Wei timing', source: 'ziwei' as const }],
    },
  ],
  provenance: {
    promptHash: 'prompt-hash',
    llmVersion: 'gemini-2.5-flash',
  },
}

const hashedBirth = {
  surname: 'hash:4a5c',
  givenName: 'hash:9b2f',
  birthDate: 'hash:date:19900102',
  birthTime: 'hash:time:0730',
}

const baseBazi = {
  pillars: {
    year: { stem: 'Jia', branch: 'Zi', hiddenStems: ['Jia'] },
    month: { stem: 'Yi', branch: 'Chou', hiddenStems: ['Yi'] },
    day: { stem: 'Bing', branch: 'Yin', hiddenStems: ['Bing'] },
  },
  dayMaster: 'Jia',
  elementScores: { wood: 50, fire: 20, earth: 10, metal: 10, water: 10 },
  imbalanceSummary: { dominant: ['wood'], lacking: ['earth'], comment: '' },
  nameAnalysis: {
    tiange: 1,
    dige: 1,
    renge: 1,
    waige: 1,
    zongge: 1,
    elementFromGrids: { wood: 1, fire: 1, earth: 1, metal: 1, water: 1 },
    auspicious: { tiange: true, dige: true, renge: true, waige: true, zongge: true },
  },
  accuracy: 'partial' as const,
}

describe('api.aiSnapshot.generate action', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function makeCtx() {
    return createCtx('clerk-test') as any
  }

  function makeDeps(ctx: any) {
    return {
      requireUserId: async () => (await ctx.auth.getUserIdentity())!.subject,
      ensureUser: async (clerkId: string) => {
        let user = await ctx.db
          .query('users')
          .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
          .unique()
        if (!user) {
          const id = await ctx.db.insert('users', { clerkId })
          user = await ctx.db.get(id)
        }
        if (!user) throw new Error('User creation failed')
        return user
      },
      getSnapshotByInputHash: async (userId: any, inputHash: string) =>
        await ctx.db
          .query('snapshots')
          .withIndex('by_user_inputHash', (q: any) => q.eq('userId', userId).eq('inputHash', inputHash))
          .unique(),
      getSnapshotBySnapshotHash: async (userId: any, snapshotHash: string) =>
        await ctx.db
          .query('snapshots')
          .withIndex('by_user_snapshotHash', (q: any) => q.eq('userId', userId).eq('snapshotHash', snapshotHash))
          .unique(),
      insertSnapshot: async (input: Record<string, unknown>) => {
        await ctx.db.insert('snapshots', input)
      },
      updateSnapshot: async ({ id, ...rest }: any) => {
        await ctx.db.patch(id, rest)
      },
      now: () => 1_706_000_000_000,
    }
  }

  it('hashes hashed birth inputs, persists snapshot, and reuses cache', async () => {
    const ctx = makeCtx()
    const callGeminiSpy = vi.spyOn(llm, 'callGeminiJSON').mockResolvedValue(mockZiWei)
    const deps = makeDeps(ctx)

    const first = await executeGenerate(ctx as any, {
      hashedBirth,
      baziData: baseBazi,
    } as any, deps)

    expect(callGeminiSpy).toHaveBeenCalledTimes(1)
    const prompt = callGeminiSpy.mock.calls[0]?.[0]
    expect(typeof prompt).toBe('string')
    expect(prompt).toContain(hashedBirth.surname)
    expect(prompt).not.toContain('1990-01-02')

    expect(first.snapshotHash).toBeDefined()
    expect(first.baziData).toEqual(baseBazi)
    expect(first.ziweiData).toEqual(mockZiWei)
    expect(first.provenance.generatedAt).toBe(1_706_000_000_000)
    expect(first.provenance.promptHash).toBe('prompt-hash')

    const stored = await ctx.db.query('snapshots').take(5)
    expect(stored).toHaveLength(1)
    const [doc] = stored as any[]
    const expectedInputHash = hash(JSON.stringify(hashedBirth))
    expect(doc.inputHash).toBe(expectedInputHash)
    expect(doc.snapshotHash).toBe(first.snapshotHash)
    expect(doc.baziData).toEqual(baseBazi)
    expect(doc.ziweiData).toEqual(mockZiWei)
    expect(doc.hashedBirth).toEqual(hashedBirth)

    callGeminiSpy.mockClear()

    const second = await executeGenerate(ctx as any, {
      hashedBirth,
      baziData: baseBazi,
    } as any, deps)

    expect(callGeminiSpy).not.toHaveBeenCalled()
    expect(second.snapshotHash).toBe(first.snapshotHash)
    const storedAfterSecond = await ctx.db.query('snapshots').take(5)
    expect(storedAfterSecond).toHaveLength(1)
  })
})
