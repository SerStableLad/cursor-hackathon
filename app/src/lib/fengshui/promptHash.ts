import type { FengShuiPromptInput } from '../zod-schemas/fengshui'

type CanonicalPromptInput = {
  plan: FengShuiPromptInput['plan']
  user: FengShuiPromptInput['user']
  partner?: FengShuiPromptInput['partner']
  rooms: Array<{
    area: FengShuiPromptInput['rooms'][number]['area']
    heading: number
    label?: string
  }>
  focusAreas: string[]
  challenges: string[]
  notes?: string
}

function byAreaThenHeading(
  a: CanonicalPromptInput['rooms'][number],
  b: CanonicalPromptInput['rooms'][number],
) {
  if (a.area === b.area) {
    return a.heading - b.heading
  }
  return a.area.localeCompare(b.area)
}

function normalizeRooms(
  rooms: FengShuiPromptInput['rooms'],
): CanonicalPromptInput['rooms'] {
  return rooms
    .map((room) =>
      room.label ? { area: room.area, heading: room.heading, label: room.label } : { area: room.area, heading: room.heading },
    )
    .sort(byAreaThenHeading)
}

function normalizeStrings(values: string[]): string[] {
  return [...values].sort((a, b) => a.localeCompare(b))
}

export function canonicalizePromptInput(input: FengShuiPromptInput): CanonicalPromptInput {
  const canonical: CanonicalPromptInput = {
    plan: input.plan,
    user: { ...input.user },
    rooms: normalizeRooms(input.rooms),
    focusAreas: normalizeStrings(input.focusAreas),
    challenges: normalizeStrings(input.challenges),
  }

  if (input.partner) {
    canonical.partner = { ...input.partner }
  }

  if (input.notes) {
    canonical.notes = input.notes
  }

  return canonical
}

function fnv1a(value: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function hashPromptInputs(input: FengShuiPromptInput): string {
  const canonical = canonicalizePromptInput(input)
  const payload = JSON.stringify(canonical)
  return fnv1a(payload)
}
