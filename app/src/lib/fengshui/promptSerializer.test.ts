import { describe, expect, it } from 'vitest'
import { FengShuiPromptInput } from '../zod-schemas/fengshui'
import { serializePromptInput } from './promptSerializer'

type RawInput = Parameters<typeof FengShuiPromptInput.parse>[0]

describe('serializePromptInput', () => {
  it('serializes solo user profile without partner data', () => {
    const solo: RawInput = {
      plan: 'free',
      rooms: [
        { area: 'bedroom', heading: 45 },
        { area: 'living', heading: 90 },
      ],
      focusAreas: ['career'],
      challenges: [],
      notes: '',
    }

    const parsed = FengShuiPromptInput.parse(solo)
    expect(serializePromptInput(parsed)).toMatchInlineSnapshot(`
"plan: free
rooms:
  - bedroom @ 45deg
  - living @ 90deg
focusAreas: career
challenges: none"
    `)
  })

  it('serializes partner profile with ordered focus areas and challenges', () => {
    const partner: RawInput = {
      plan: 'free',
      partner: {
        name: 'Li Wei',
        birthdate: '1991-09-12',
        birthTime: '08:30',
        gender: 'male',
        timezone: 'Asia/Hong_Kong',
      },
      rooms: [
        { area: 'study', heading: 120 },
        { area: 'bedroom', heading: 12, label: 'Primary' },
        { area: 'living', heading: 72 },
      ],
      focusAreas: ['relationships', ' wealth ', 'career'],
      challenges: ['clutter', ' cold lighting ', 'stale air'],
      notes: 'Prefers natural textures',
    }

    const parsed = FengShuiPromptInput.parse(partner)
    const serialized = serializePromptInput(parsed)

    expect(serialized).toMatchInlineSnapshot(`
"plan: free
partnerBirthdate: 1991-09-12
rooms:
  - bedroom @ 12deg (label: Primary)
  - living @ 72deg
  - study @ 120deg
focusAreas: career, relationships, wealth
challenges: clutter, cold lighting, stale air
notes: Prefers natural textures"
    `)

    const permuted = FengShuiPromptInput.parse({
      ...partner,
      focusAreas: ['career', 'relationships', 'wealth'],
      challenges: ['stale air', 'clutter', 'cold lighting'],
      rooms: [
        { area: 'living', heading: 72 },
        { area: 'bedroom', heading: 12, label: 'Primary' },
        { area: 'study', heading: 120 },
      ],
    })

    expect(serializePromptInput(permuted)).toBe(serialized)
  })
})
