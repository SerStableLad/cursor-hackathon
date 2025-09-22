import type { FengShuiPromptInput } from '../zod-schemas/fengshui'
import { canonicalizePromptInput } from './promptHash'

function formatPerson(person: FengShuiPromptInput['user']): string {
  const segments = [person.name, person.gender, `birthdate ${person.birthdate}`]
  if (person.birthTime) {
    segments.push(`time ${person.birthTime}`)
  }
  segments.push(`timezone ${person.timezone}`)
  return segments.join(' | ')
}

function formatRooms(rooms: ReturnType<typeof canonicalizePromptInput>['rooms']): string {
  const lines = rooms.map((room) => {
    const base = `${room.area} @ ${room.heading}deg`
    return room.label ? `${base} (label: ${room.label})` : base
  })
  return lines.map((line) => `  - ${line}`).join('\n')
}

function formatList(label: string, values: string[], emptyValue: string): string {
  return values.length > 0 ? `${label}: ${values.join(', ')}` : `${label}: ${emptyValue}`
}

export function serializePromptInput(input: FengShuiPromptInput): string {
  const canonical = canonicalizePromptInput(input)
  const lines: string[] = []

  lines.push(`plan: ${canonical.plan}`)
  lines.push(`user: ${formatPerson(canonical.user)}`)

  if (canonical.partner) {
    lines.push(`partner: ${formatPerson(canonical.partner)}`)
  }

  if (canonical.rooms.length > 0) {
    lines.push('rooms:')
    lines.push(formatRooms(canonical.rooms))
  }

  lines.push(formatList('focusAreas', canonical.focusAreas, 'none'))
  lines.push(formatList('challenges', canonical.challenges, 'none'))

  if (canonical.notes) {
    lines.push(`notes: ${canonical.notes}`)
  }

  return lines.join('\n')
}
