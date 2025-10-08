import { z } from 'zod'
import { FENG_SHUI_AREAS, FENG_SHUI_ELEMENTS } from '../fengshui/constants'

// Allowed rooms/locations per Convex schema and PRD §6
export const Room = z.enum(FENG_SHUI_AREAS)

const ElementEmoji = z.enum(FENG_SHUI_ELEMENTS)

export const Recommendation = z
  .object({
    area: Room, // the room/zone recommendation applies to
    action: z.string().min(1).max(220), // concrete step
    rationale: z.string().min(1).max(300), // reasoning for the step
    priority: z.number().int().min(1).max(10), // lower number = higher priority
    element: ElementEmoji.optional(),
  })
  .strict()

export const FengShuiInsights = z
  .object({
    recos: z
      .array(Recommendation)
      .min(4)
      .max(12)
      .superRefine((arr, ctx) => {
        // ensure priorities are positive and unique (soft requirement for ranking)
        const seen = new Set<number>()
        const perArea = new Map<string, number>()
        for (const r of arr) {
          if (seen.has(r.priority)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `duplicate priority: ${r.priority}`,
              path: ['recos'],
            })
            break
          }
          seen.add(r.priority)
          perArea.set(r.area, (perArea.get(r.area) ?? 0) + 1)
        }
        for (const [area, count] of perArea.entries()) {
          if (count > 3) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `area "${area}" has ${count} recommendations (maximum is 3)`,
              path: ['recos'],
            })
          }
        }
      }),
  })
  .strict()

export type Room = z.infer<typeof Room>
export type Recommendation = z.infer<typeof Recommendation>
export type FengShuiInsights = z.infer<typeof FengShuiInsights>

export function validateFengShuiInsights(
  obj: unknown
): { ok: true } | { ok: false; errors: string[] } {
  const res = FengShuiInsights.safeParse(obj)
  if (res.success) return { ok: true }
  return {
    ok: false,
    errors: res.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`),
  }
}

const PLAN = ['free', 'premium'] as const
const GENDERS = ['female', 'male', 'nonbinary', 'preferNotToSay'] as const

const isoDate = z
  .string()
  .trim()
  .regex(/^(19|20)\d{2}-\d{2}-\d{2}$/) // YYYY-MM-DD, limited to 1900-2099 for sanity

const normalizeSpaces = (value: string) => value.trim().replace(/\s+/g, ' ')

const humanName = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return value
    const normalised = normalizeSpaces(value)
    return normalised === '' ? undefined : normalised
  },
  z.string().min(1).max(100),
)

const optionalTime = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return value
    const trimmed = value.trim()
    return trimmed === '' ? undefined : trimmed
  },
  z
    .string()
    .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
    .optional(),
)

const timezone = z.string().trim().min(2).max(60)

const person = z
  .object({
    name: humanName,
    birthdate: isoDate,
    birthTime: optionalTime,
    gender: z.enum(GENDERS),
    timezone,
  })
  .strict()

const optionalLabel = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return value
    const trimmed = normalizeSpaces(value)
    return trimmed === '' ? undefined : trimmed
  },
  z.string().min(1).max(40).optional(),
)

const clampHeading = (value: number) => {
  if (Number.isNaN(value) || !Number.isFinite(value)) return 0
  const integer = value < 0 ? Math.ceil(value) : Math.floor(value)
  if (integer < 0) return 0
  if (integer > 360) return 360
  return integer
}

const roomInput = z
  .object({
    area: Room,
    heading: z.coerce.number().transform((value) => clampHeading(value)),
    label: optionalLabel,
  })
  .strict()

function normalizeStringList(values: readonly string[], limit: number) {
  const normalized: string[] = []
  for (const raw of values) {
    const trimmed = raw.trim()
    if (!trimmed) continue
    if (normalized.includes(trimmed)) continue
    normalized.push(trimmed)
    if (normalized.length >= limit) break
  }
  return normalized
}

const focusAreas = z
  .array(z.string())
  .transform((value) => normalizeStringList(value, 3))
  .pipe(z.array(z.string()).min(1).max(3))

const challenges = z
  .array(z.string())
  .transform((value) => normalizeStringList(value, 3))
  .pipe(z.array(z.string()).max(3))

const notes = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return value
    const trimmed = value.trim()
    return trimmed === '' ? undefined : trimmed
  },
  z.string().max(360).optional(),
)

export const FengShuiPromptInput = z
  .object({
    plan: z.enum(PLAN),
    partner: person.optional(),
    rooms: z
      .array(roomInput)
      .min(1)
      .max(6)
      .transform((rooms) => {
        const uniqueByArea = new Map<Room, typeof rooms[number]>()
        for (const room of rooms) {
          if (!uniqueByArea.has(room.area)) {
            uniqueByArea.set(room.area, room)
          }
        }
        return Array.from(uniqueByArea.values()).slice(0, 6)
      }),
    focusAreas,
    challenges,
    notes,
  })
  .strict()

export type FengShuiPromptInput = z.infer<typeof FengShuiPromptInput>
