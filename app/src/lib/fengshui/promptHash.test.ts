import { describe, expect, it } from 'vitest'
import { FengShuiPromptInput } from '../zod-schemas/fengshui'
import { hashPromptInputs } from './promptHash'

type RawInput = Parameters<typeof FengShuiPromptInput.parse>[0]

const baseInput: RawInput = {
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
    { area: 'bedroom', heading: 12, label: 'Master' },
    { area: 'living', heading: 72 },
    { area: 'study', heading: 120 },
  ],
  focusAreas: ['career', 'wealth', 'relationships'],
  challenges: ['clutter', 'cold lighting'],
  notes: 'Prefers natural textures',
}

describe('hashPromptInputs', () => {
  it('produces identical digest for permutations and whitespace variants', () => {
    const canonical = FengShuiPromptInput.parse(baseInput)

    const permuted = FengShuiPromptInput.parse({
      ...baseInput,
      focusAreas: [' wealth ', 'career', 'relationships'],
      challenges: ['  cold lighting  ', 'clutter'],
      rooms: [
        { area: 'study', heading: 120 },
        { area: 'bedroom', heading: 12.4, label: '  Master  ' },
        { area: 'living', heading: 72 },
      ],
      notes: '  Prefers natural textures  ',
    })

    expect(hashPromptInputs(canonical)).toBe(hashPromptInputs(permuted))
  })

  it('changes digest when meaningful data changes', () => {
    const canonical = FengShuiPromptInput.parse(baseInput)

    const modified = {
      ...canonical,
      rooms: canonical.rooms.map((room) =>
        room.area === 'bedroom' ? { ...room, heading: 180 } : room,
      ),
    }

    expect(hashPromptInputs(canonical)).not.toBe(hashPromptInputs(modified))
  })
})
