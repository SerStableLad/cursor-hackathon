import { describe, expect, it } from 'vitest'
import * as fengshui from '../fengshui'

const { FengShuiPromptInput } = fengshui as { FengShuiPromptInput?: any }

function requireSchema() {
  if (!FengShuiPromptInput) {
    throw new Error('FengShuiPromptInput export not found')
  }
  return FengShuiPromptInput
}

type Input = Record<string, unknown>

function makeValidInput(overrides: Input = {}): Input {
  return {
    plan: 'premium',
    user: {
      name: 'Mei Lin',
      birthdate: '1990-02-04',
      birthTime: '06:45',
      gender: 'female',
      timezone: 'Asia/Shanghai',
    },
    partner: {
      name: 'Li Wei',
      birthdate: '1991-09-12',
      birthTime: '08:30',
      gender: 'male',
      timezone: 'Asia/Hong_Kong',
    },
    rooms: [
      { area: 'bedroom', heading: 45 },
      { area: 'living', heading: 228 },
    ],
    focusAreas: ['career'],
    challenges: ['clutter'],
    notes: 'Prefers natural materials',
    ...overrides,
  }
}

describe('FengShuiPromptInput schema', () => {
  it('requires user basics and at least one compass reading', () => {
    const schema = requireSchema()
    const result = schema.safeParse(
      makeValidInput({
        user: { ...makeValidInput().user, name: ' ' },
        rooms: [],
        focusAreas: [],
      }),
    )
    expect(result.success).toBe(false)
    if (!result.success) {
      const issues = result.error.issues.map((issue) => issue.path.join('.'))
      expect(issues).toContain('user.name')
      expect(issues).toContain('rooms')
      expect(issues).toContain('focusAreas')
    }
  })

  it('enforces premium gating for partner details', () => {
    const schema = requireSchema()
    const freePlan = schema.safeParse(
      makeValidInput({ plan: 'free', partner: undefined })
    )
    expect(freePlan.success).toBe(true)
    if (freePlan.success) {
      expect(freePlan.data.partner).toBeUndefined()
    }

    const rejected = schema.safeParse(
      makeValidInput({ plan: 'free' })
    )
    expect(rejected.success).toBe(false)
    if (!rejected.success) {
      const messages = rejected.error.issues.map((issue) => issue.message)
      expect(messages.join('\n')).toMatch(/premium/i)
    }
  })

  it('normalises whitespace, clamps headings, and limits list lengths', () => {
    const schema = requireSchema()
    const parsed = schema.parse(
      makeValidInput({
        plan: 'premium',
        user: {
          name: '  Mei  Lin  ',
          birthdate: '1990-02-04',
          birthTime: ' 06:45 ',
          gender: 'female',
          timezone: ' Asia/Shanghai ',
        },
        partner: {
          name: '  Li  Wei ',
          birthdate: '1991-09-12',
          birthTime: '08:30',
          gender: 'male',
          timezone: ' Asia/Hong_Kong ',
        },
        rooms: [
          { area: 'bedroom', heading: 725.2, label: '  Master  ' },
          { area: 'living', heading: -30 },
          { area: 'workstation', heading: 181.7 },
          { area: 'study', heading: 120 },
        ],
        focusAreas: [' career ', 'health', ' wealth ', 'relationships'],
        challenges: ['  clutter ', 'lack of light', ' stale qi ', 'too much noise'],
        notes: '  Needs more grounding  ',
      }),
    )

    expect(parsed.user.name).toBe('Mei Lin')
    expect(parsed.user.birthTime).toBe('06:45')
    expect(parsed.user.timezone).toBe('Asia/Shanghai')

    expect(parsed.partner?.name).toBe('Li Wei')
    expect(parsed.partner?.timezone).toBe('Asia/Hong_Kong')

    expect(parsed.rooms).toHaveLength(4)
    expect(parsed.rooms.map((room: any) => room.heading)).toEqual([360, 0, 181, 120])
    expect(parsed.rooms[0].label).toBe('Master')

    expect(parsed.focusAreas).toEqual(['career', 'health', 'wealth'])
    expect(parsed.challenges).toEqual(['clutter', 'lack of light', 'stale qi'])
    expect(parsed.notes).toBe('Needs more grounding')
  })
})
