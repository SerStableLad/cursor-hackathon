import type { Room } from '../zod-schemas/fengshui'

type CacheMatch = 'hash' | 'legacy'

export type CacheTelemetryInput = {
  promptHash: string
  plan: string
  hasPartner: boolean
  forceFresh: boolean
  areas?: Room[]
  areasKey?: string
  cacheMatch?: CacheMatch
}

export function normalizeRooms(raw: Room[]): Room[] {
  const seen = new Set<Room>()
  const unique: Room[] = []
  for (const area of raw) {
    if (!seen.has(area)) {
      seen.add(area)
      unique.push(area)
    }
  }
  return unique
}

export function buildAreasKey(areas: Room[]): string {
  return [...areas].sort().join('|')
}

export function buildCacheKey(areas: Room[], promptHash: string): string {
  const normalized = normalizeRooms(areas)
  const key = buildAreasKey(normalized)
  return `${key}#${promptHash}`
}

export function materializeCachedRecommendations(areas: any[], requestedAreas: Room[]) {
  if (!areas.length) return null
  const hasRecosByArea = new Map<Room, boolean>()
  const recos: Array<{ area: Room; action: string; rationale: string; priority: number; element?: string }> = []
  for (const area of areas) {
    const areaName = area.area as Room
    const items: any[] = Array.isArray(area.recos) ? area.recos : []
    if (items.length > 0) hasRecosByArea.set(areaName, true)
    for (const item of items) {
      recos.push({
        area: areaName,
        action: item.action,
        rationale: item.explainer,
        priority: item.priority,
        element: item.element ?? undefined,
      })
    }
  }
  const allCovered = requestedAreas.every((area) => hasRecosByArea.get(area))
  if (!allCovered) return null
  recos.sort((a, b) => a.priority - b.priority)
  return { recos }
}

export function buildCacheTelemetryBase(input: CacheTelemetryInput) {
  const { promptHash, plan, hasPartner, forceFresh, areas, areasKey, cacheMatch } = input
  const base: Record<string, unknown> = {
    promptHash,
    hash: promptHash,
    plan,
    premium: plan === 'premium',
    hasPartner,
    forceFresh,
  }
  if (areas !== undefined) {
    base.areas = [...areas]
  }
  if (areasKey !== undefined) {
    base.areasKey = areasKey
  }
  if (cacheMatch !== undefined) {
    base.cacheMatch = cacheMatch
  }
  return base
}

export function createTelemetryEmitter(
  emit: (name: string, data: Record<string, unknown>) => void,
  base: Record<string, unknown>,
) {
  return {
    event: (name: string, data?: Record<string, unknown>) => {
      emit(name, { ...base, ...(data ?? {}) })
    },
  }
}
