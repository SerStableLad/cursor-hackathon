import { canonicalizePromptInput } from '../fengshui/promptHash'
import { headingToDirection, COMPASS_DIRECTION_LABELS } from '../fengshui/compass'
import { FENG_SHUI_AREA_LABELS, FENG_SHUI_AREAS } from '../fengshui/constants'
import { FengShuiInsights, Room, FengShuiPromptInput as FengShuiPromptInputSchema } from '../zod-schemas/fengshui'
import { sanitizeFengShuiInsights } from './safety'
import { formatErrorForPrompt, formatErrorForTelemetry } from './errorFormatting'
import type { Telemetry } from './telemetry'
import type { DerivedSnapshot } from '../zod-schemas/derived'
import type { FengShuiPromptInput } from '../zod-schemas/fengshui'

type CanonicalPromptInput = ReturnType<typeof canonicalizePromptInput>

const REQUIREMENTS_LINES = [
  '- Use the BaZi snapshot (dayMaster, pillars, elementScores) to strengthen lacking elements and moderate dominant ones.',
  '- Return 1–3 recommendations for each provided area (maximum 12 total); each object must include {"area","action","rationale","element","priority"} with unique positive integer priorities (1 is highest).',
  '- The "element" must be a single emoji from [🔥, 🌊, 🌬️, 🌍, 🪵] representing the balancing element applied.',
  '- Rationale: 1–2 sentences referencing how the action balances or enhances the BaZi profile (name elements/dominant vs. lacking when relevant).',
  '- Keep actions practical and reversible (colors/materials, layout tweaks, plants, lighting, airflow, symbolic objects). No renovations, structural changes, or unsafe claims.',
  '- Safety: never include medical, financial, or legal advice.',
]

const REQUIREMENTS_BLOCK = REQUIREMENTS_LINES.join('\n')

const ELEMENT_ORDER = ['wood', 'fire', 'earth', 'metal', 'water'] as const

type AreaSlug = (typeof FENG_SHUI_AREAS)[number]

function normaliseAreaKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const AREA_NORMALIZATION_MAP: Map<string, AreaSlug> = (() => {
  const map = new Map<string, AreaSlug>()
  for (const area of FENG_SHUI_AREAS) {
    const slugKey = normaliseAreaKey(area)
    map.set(slugKey, area)
    map.set(area, area)

    const label = FENG_SHUI_AREA_LABELS[area]
    if (label) {
      const labelKey = normaliseAreaKey(label)
      map.set(labelKey, area)
      const collapsed = labelKey.replace(/\s+/g, '')
      if (!map.has(collapsed)) {
        map.set(collapsed, area)
      }
    }
  }
  return map
})()

function normalizeAreaSlug(value: unknown): AreaSlug | null {
  if (typeof value !== 'string') return null
  const variants = [value, value.trim(), value.toLowerCase(), value.replace(/\s+/g, ' ')]
  for (const variant of variants) {
    const key = normaliseAreaKey(variant)
    if (!key) continue
    const match = AREA_NORMALIZATION_MAP.get(key) ?? AREA_NORMALIZATION_MAP.get(key.replace(/\s+/g, ''))
    if (match) return match
  }
  return null
}

function formatElementMap(map: Record<string, number> | undefined | null): string {
  if (!map) return 'none'
  const parts: string[] = []
  for (const element of ELEMENT_ORDER) {
    if (Object.prototype.hasOwnProperty.call(map, element)) {
      const value = map[element]
      if (value !== undefined) {
        parts.push(`${element}=${value}`)
      }
    }
  }
  return parts.length > 0 ? parts.join(', ') : 'none'
}

function formatList(values: readonly string[] | undefined | null): string {
  if (!values || values.length === 0) return 'none'
  return values.join(', ')
}

function formatPillar(stem?: string | null, branch?: string | null): string {
  const s = stem ?? ''
  const b = branch ?? ''
  const combined = `${s}-${b}`.replace(/^-|-$/g, '')
  return combined || 'unknown'
}

function buildBaZiSnapshotSection(snapshot: DerivedSnapshot | null | undefined): string | null {
  if (!snapshot) return null
  try {
    const lines: string[] = []
    lines.push('BaZi snapshot:')
    lines.push(`- Day Master: ${snapshot.dayMaster ?? 'unknown'}`)
    const year = formatPillar(snapshot.pillars?.year?.stem, snapshot.pillars?.year?.branch)
    const month = formatPillar(snapshot.pillars?.month?.stem, snapshot.pillars?.month?.branch)
    const day = formatPillar(snapshot.pillars?.day?.stem, snapshot.pillars?.day?.branch)
    lines.push(`- Year Pillar: ${year}`)
    lines.push(`- Month Pillar: ${month}`)
    lines.push(`- Day Pillar: ${day}`)
    if (snapshot.pillars?.hour) {
      const hour = formatPillar(snapshot.pillars.hour.stem, snapshot.pillars.hour.branch)
      lines.push(`- Hour Pillar: ${hour}`)
    }
    lines.push(`- Element scores: ${formatElementMap(snapshot.elementScores ?? undefined)}`)
    lines.push(`- Dominant elements: ${formatList(snapshot.imbalanceSummary?.dominant)}`)
    lines.push(`- Lacking elements: ${formatList(snapshot.imbalanceSummary?.lacking)}`)
    lines.push(`- Name elements: ${formatElementMap(snapshot.nameAnalysis?.elementFromGrids ?? undefined)}`)
    return lines.join('\n')
  } catch {
    return null
  }
}

function parsePromptInputs(raw: unknown): CanonicalPromptInput | null {
  if (!raw || typeof raw !== 'object') return null
  const parsed = FengShuiPromptInputSchema.safeParse(raw)
  if (!parsed.success) return null
  return canonicalizePromptInput(parsed.data)
}

function formatRoomLine(room: CanonicalPromptInput['rooms'][number]): string {
  const heading = Math.round(room.heading)
  const direction = headingToDirection(room.heading)
  const directionLabel = COMPASS_DIRECTION_LABELS[direction] ?? direction
  const areaLabel = FENG_SHUI_AREA_LABELS[room.area] ?? room.area
  const display = room.label ? `${areaLabel} (${room.label})` : areaLabel
  return `  - ${display} — ${heading}° → ${directionLabel}`
}

function buildHomeContextSection(canonical: CanonicalPromptInput): string {
  const lines: string[] = []
  lines.push('Home context:')
  if (canonical.notes) {
    lines.push(`- Notes: ${canonical.notes}`)
  }
  if (canonical.partner) {
    lines.push(`- Partner DOB: ${canonical.partner.birthdate}`)
  }
  if (canonical.rooms.length > 0) {
    lines.push('- Compass rooms (heading° → direction):')
    for (const room of canonical.rooms) {
      lines.push(formatRoomLine(room))
    }
  }
  return lines.join('\n')
}

type PromptBuilder = (attempt: number, previousError: string | null) => string

function createPromptBuilder({
  derivedSnapshot,
  areas,
  inputs,
}: {
  derivedSnapshot: DerivedSnapshot | null | undefined
  areas: Array<Room>
  inputs: unknown
}): PromptBuilder {
  const canonicalPrompt = parsePromptInputs(inputs)
  const homeContextSection = canonicalPrompt ? buildHomeContextSection(canonicalPrompt) : null
  const snapshotSection = buildBaZiSnapshotSection(derivedSnapshot)
  const uniqueAreas = Array.from(new Set(areas)) as Room[]
  const areaLabels = uniqueAreas.map((area) => FENG_SHUI_AREA_LABELS[area] ?? area)
  const areaSlugList = uniqueAreas.join(', ')
  const areaLabelList = areaLabels.join(', ')

  return (attempt, previousError) => {
    const sections: string[] = []
    sections.push('Return a strict JSON object of the form {"recos": [...]}; output JSON only (no markdown). Provide between 4 and 12 total recommendations, with no more than 3 per area.')
    sections.push('Each recommendation object must include the keys ["area","action","rationale","element","priority"] with unique integer priorities (1 = highest). Ensure every selected area has at least one recommendation and at most three.')
    sections.push(`Use "area" values exactly from: ${areaSlugList}.`)
    sections.push(`Selected areas: ${areaLabelList}.`)
    sections.push('The "element" value must be an emoji from [🔥, 🌊, 🌬️, 🌍, 🪵]. Explain in the rationale how the action balances or enhances the BaZi profile (dominant vs lacking elements).')

    if (snapshotSection) {
      sections.push(snapshotSection)
    }

    if (homeContextSection) {
      sections.push(homeContextSection)
    }

    sections.push(`Requirements:\n${REQUIREMENTS_BLOCK}`)

    const formattedError = formatErrorForPrompt(previousError)
    if (attempt > 0 && formattedError) {
      sections.push(`Previous error: ${formattedError}`)
    }

    return sections.join('\n')
  }
}

export type LLM = (prompt: string) => Promise<unknown>

export type GenerateFengShuiArgs = {
  derivedSnapshot: DerivedSnapshot
  areas: Array<Room>
  inputs?: Record<string, unknown>
  llm: LLM
  maxRetries?: number
  telemetry?: Telemetry
}

export async function generateFengShui({ derivedSnapshot: _derivedSnapshot, areas, inputs: _inputs, llm, maxRetries = 2, telemetry }: GenerateFengShuiArgs) {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
  const buildPrompt = createPromptBuilder({ derivedSnapshot: _derivedSnapshot, areas, inputs: _inputs })
  let lastError: string | null = null
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const prompt = buildPrompt(attempt, attempt > 0 ? lastError : null)
      const raw = await llm(prompt)
      const parsedJSON = typeof raw === 'string' ? JSON.parse(raw) : raw
      // Coerce common variants to the expected shape
      let obj: unknown = parsedJSON
      if (Array.isArray(parsedJSON)) {
        obj = { recos: parsedJSON }
      } else if (parsedJSON && typeof parsedJSON === 'object' && !('recos' in (parsedJSON as any))) {
        const maybe = (parsedJSON as any).recommendations || (parsedJSON as any).items
        if (Array.isArray(maybe)) obj = { recos: maybe }
      }
      if (Array.isArray((obj as any)?.recos)) {
        ;(obj as any).recos = (obj as any).recos.map((entry: any) => {
          if (!entry || typeof entry !== 'object') return entry
          const normalised = normalizeAreaSlug(entry.area)
          if (normalised && normalised !== entry.area) {
            return { ...entry, area: normalised }
          }
          return entry
        })
      }
      const parsed = FengShuiInsights.parse(obj)
      telemetry?.event('ai.fengshui.success', { areas: areas.join(','), attempt })
      return sanitizeFengShuiInsights(parsed)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      lastError = message
      const telemetryError = formatErrorForTelemetry(err)
      telemetry?.event('ai.fengshui.retry', { areas: areas.join(','), attempt, error: telemetryError })
      console.warn('[ai.generateFengShui] validation failure', { attempt, error: message })
      if (attempt === maxRetries) throw err
      await sleep(10 * Math.pow(2, attempt))
    }
  }
  throw new Error('unreachable')
}
