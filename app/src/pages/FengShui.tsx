import { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { useAction, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import Card from '@/components/ui/card'
import Explainer from '@/components/patterns/Explainer'
import { useDerivedSnapshot } from '@/contexts/DerivedSnapshotContext'
import { FengShuiInsights, FengShuiPromptInput, type Room } from '@/lib/zod-schemas/fengshui'
import {
  type FengShuiOnboardingStoredState,
  useFengShuiOnboarding,
} from '@/components/fengshui/useFengShuiOnboarding'
import FengShuiOnboardingModal, { type PartnerInvitePayload } from '@/components/fengshui/FengShuiOnboardingModal'
import { FENG_SHUI_AREAS, FENG_SHUI_AREA_LABELS, type FengShuiAreaId, type CompassDirection } from '@/lib/fengshui/constants'
import FengShuiCards, {
  DIRECTION_LABELS,
  type FengShuiAreaGroup,
  type FengShuiCardRecommendation,
} from '@/components/fengshui/FengShuiCards'
import { useNoAuth } from '@/lib/noauth'
import { hashObject } from '@/lib/hash'

type StoredAreaReco = {
  _id: string
  action: string
  explainer: string
  element?: string | null
  priority: number
  createdAt?: number | null
}

type StoredArea = {
  _id: string
  area: FengShuiAreaId
  direction: CompassDirection
  label: string | null
  updatedAt?: number | null
  recos: StoredAreaReco[]
}

type LatestPayload = {
  areasKey: string | null
  areas: StoredArea[]
  recos: FengShuiCardRecommendation[]
}

type HasRecommendationsResult = {
  hasAny: boolean
}

type OnboardingController = ReturnType<typeof useFengShuiOnboarding>

type EntryGateInput = {
  existence: HasRecommendationsResult | undefined
  latest: LatestPayload[] | undefined
  onboarding: OnboardingController
}

type EntryGateState = {
  hasAnyRecommendations: boolean
  forceOnboarding: boolean
  showOnboarding: boolean
  shouldResetOnboarding: boolean
}

function buildAutoGenerationKey(state: FengShuiOnboardingStoredState | null): string | null {
  if (!state || !Array.isArray(state.rooms) || state.rooms.length === 0) return null
  const roomsKey = state.rooms.map((room) => ({
    area: room?.area,
    heading: typeof room?.heading === 'number' ? room.heading : null,
    direction: room?.direction ?? null,
  }))
  const focusAreas = Array.isArray(state.focusAreas) ? [...state.focusAreas].sort() : []
  const challenges = Array.isArray(state.challenges) ? [...state.challenges].sort() : []
  const partnerKey = state.livingSituation === 'partner' ? state.partner?.birthdate ?? '' : 'solo'
  return JSON.stringify({ roomsKey, focusAreas, challenges, partnerKey })
}

const REQUIRED_ROOM_AREAS: ReadonlyArray<FengShuiAreaId> = ['entrance', 'bedroom', 'kitchen', 'study']

function isFengShuiAreaId(value: unknown): value is FengShuiAreaId {
  return typeof value === 'string' && FENG_SHUI_AREAS.some((candidate) => candidate === value)
}

function createPromptInputFromState(state: FengShuiOnboardingStoredState): FengShuiPromptInput | null {
  if (!state.rooms || state.rooms.length === 0) return null

  const roomLookup = new Map<FengShuiAreaId, typeof state.rooms[number]>()
  for (const room of state.rooms) {
    if (!room) continue
    if (!isFengShuiAreaId(room.area)) continue
    roomLookup.set(room.area, room)
  }

  const rooms: FengShuiPromptInput['rooms'] = []
  for (const area of REQUIRED_ROOM_AREAS) {
    const entry = roomLookup.get(area)
    if (!entry) return null
    if (typeof entry.heading !== 'number' || Number.isNaN(entry.heading)) return null
    if (!entry.direction) return null
    rooms.push({
      area,
      heading: Number(entry.heading),
      label: entry.label ?? undefined,
    })
  }

  const focusAreas = Array.isArray(state.focusAreas)
    ? state.focusAreas.map((item) => item.trim()).filter(Boolean)
    : []
  const ensuredFocusAreas = focusAreas.length > 0 ? focusAreas : ['overall harmony']

  const challenges = Array.isArray(state.challenges)
    ? state.challenges.map((item) => item.trim()).filter(Boolean)
    : []

  const raw: Record<string, unknown> = {
    plan: 'free',
    rooms,
    focusAreas: ensuredFocusAreas,
    challenges,
    notes: '',
  }

  if (state.livingSituation === 'partner') {
    const partner = state.partner
    if (!partner || !partner.birthdate) return null
    const partnerName = partner.name?.trim() ?? ''
    raw.partner = {
      name: partnerName !== '' ? partnerName : 'Partner',
      birthdate: partner.birthdate,
      birthTime: partner.birthTime?.trim() ?? '',
      gender: partner.gender ?? 'preferNotToSay',
      timezone: partner.timezone ?? 'UTC',
    }
  }

  try {
    return FengShuiPromptInput.parse(raw)
  } catch {
    return null
  }
}

function deriveEntryGate({ existence, latest, onboarding }: EntryGateInput): EntryGateState {
  const latestCollection = Array.isArray(latest) ? latest : undefined
  const fallbackHasAny = latestCollection ? latestCollection.length > 0 : false
  const hasAnyRecommendations = existence ? existence.hasAny : fallbackHasAny

  const shouldForceBase = existence
    ? !existence.hasAny
    : latestCollection
      ? latestCollection.length === 0
      : false

  const hasCompleted = onboarding.selectors.hasCompleted
  const shouldResetOnboarding = hasCompleted && shouldForceBase

  const forceOnboarding = shouldForceBase
  const showOnboarding =
    (shouldResetOnboarding || !hasCompleted) &&
    (forceOnboarding || (!hasAnyRecommendations && (onboarding.showOnboarding || shouldResetOnboarding)))

  return { hasAnyRecommendations, forceOnboarding, showOnboarding, shouldResetOnboarding }
}

export default function FengShuiPage() {
  const { snapshot, setSnapshot } = useDerivedSnapshot()
  const baziSnapshot = snapshot?.bazi ?? null
  const noAuth = useNoAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recos, setRecos] = useState<ReturnType<typeof FengShuiInsights.parse> | null>(null)
  const [flipped, setFlipped] = useState<Partial<Record<FengShuiAreaId, boolean>>>({})
  const [onboardingSnapshot, setOnboardingSnapshot] = useState<FengShuiOnboardingStoredState | null>(null)
  const [roomDirections, setRoomDirections] = useState<
    Array<{ area: FengShuiAreaId; direction: CompassDirection; heading?: number }>
  >([])
  const lastAutoGenerationKey = useRef<string | null>(null)
  const onboarding = useFengShuiOnboarding({ onChange: setOnboardingSnapshot })
  const isPartnerFlow = onboarding.selectors.isPartnerFlow
  const generate = useAction(api.aiFengShui.generate)
  const sendPartnerInvite = useAction(api.fengshui.sendPartnerInvite)
  const handlePartnerInvite = async ({ inviteType, ...rest }: PartnerInvitePayload) => {
    await sendPartnerInvite({ ...rest, inviteType })
  }
  const baseQueryArgs = noAuth ? 'skip' : undefined
  const recommendationsExistence = useQuery(api.fengshui.hasRecommendationsForUser, baseQueryArgs)
  const latest = useQuery(api.fengshui.listLatest, noAuth ? 'skip' : { limit: 1 })
  const latestSnapshot = useQuery(api.snapshots.latest, baseQueryArgs)
  const { showOnboarding, forceOnboarding, shouldResetOnboarding } = deriveEntryGate({ existence: recommendationsExistence, latest, onboarding })
  const latestGroup = Array.isArray(latest) && latest.length > 0 ? latest[0] : null
  const [areasMeta, setAreasMeta] = useState<Map<FengShuiAreaId, { label?: string; direction: CompassDirection }>>(
    () => new Map(),
  )

  useEffect(() => {
    if (forceOnboarding) {
      onboarding.actions.setStep('household')
    }
  }, [forceOnboarding, onboarding.actions])

  useEffect(() => {
    if (shouldResetOnboarding) {
      onboarding.actions.reopen()
    }
  }, [shouldResetOnboarding, onboarding.actions])

  useEffect(() => {
    if (snapshot) return
    if (latestSnapshot === undefined || latestSnapshot === null) return
    try {
      const next = latestSnapshot as any
      setSnapshot({
        version: 'v3',
        snapshotHash: next.snapshotHash ?? `legacy:${hashObject(next.baziData)}`,
        bazi: next.baziData,
        ziwei: next.ziweiData ?? null,
        provenance: next.provenance ?? null,
      })
    } catch {
      // ignore invalid snapshot payloads
    }
  }, [snapshot, latestSnapshot, setSnapshot])

  useEffect(() => {
    if (latestGroup && latestGroup.recos) {
      try {
        const parsed = FengShuiInsights.parse({ recos: latestGroup.recos })
        setRecos(parsed)
        setFlipped({})
      } catch {
        // ignore invalid stored data
      }
    }
  }, [latestGroup])

  useEffect(() => {
    if (!latestGroup?.areas) {
      setAreasMeta(new Map())
      return
    }
    const map = new Map<FengShuiAreaId, { label?: string; direction: CompassDirection }>()
    for (const area of latestGroup.areas) {
      map.set(area.area, {
        label: area.label ?? undefined,
        direction: area.direction ?? 'unknown',
      })
    }
    setAreasMeta(map)
  }, [latestGroup])

  useEffect(() => {
    if (!onboardingSnapshot?.rooms || onboardingSnapshot.rooms.length === 0) {
      setRoomDirections([])
      return
    }
    const mapped: Array<{ area: FengShuiAreaId; direction: CompassDirection; heading?: number }> = []
    for (const room of onboardingSnapshot.rooms) {
      if (!room || !room.direction) continue
      if (!isFengShuiAreaId(room.area)) continue
      mapped.push({ area: room.area, direction: room.direction, heading: room.heading })
    }
    setRoomDirections(mapped)
  }, [onboardingSnapshot])

  const areaOrder = useMemo<FengShuiAreaId[]>(() => {
    if (latestGroup?.areas?.length) {
      const unique: FengShuiAreaId[] = []
      for (const entry of latestGroup.areas) {
        if (!unique.includes(entry.area)) unique.push(entry.area)
      }
      return unique
    }
    return [...FENG_SHUI_AREAS]
  }, [latestGroup])

  const fallbackFromStored = useMemo(() => {
    if (!latestGroup?.areas) return new Map<FengShuiAreaId, FengShuiCardRecommendation[]>([])
    const map = new Map<FengShuiAreaId, FengShuiCardRecommendation[]>()
    for (const area of latestGroup.areas) {
      const entries = area.recos
        .slice()
        .sort((a: StoredAreaReco, b: StoredAreaReco) => (a.priority ?? 0) - (b.priority ?? 0))
        .map((reco: StoredAreaReco) => ({
          area: area.area,
          action: reco.action,
          rationale: reco.explainer,
          priority: reco.priority ?? 0,
          element: reco.element ?? undefined,
        }))
      map.set(area.area, entries)
    }
    return map
  }, [latestGroup])

  const groupedByArea = useMemo<FengShuiAreaGroup[]>(() => {
    const buckets = new Map<FengShuiAreaId, FengShuiCardRecommendation[]>(areaOrder.map((area) => [area, []]))

    if (recos) {
      for (const item of recos.recos) {
        const arr = buckets.get(item.area)
        if (arr) arr.push(item)
      }
    } else {
      for (const [area, items] of fallbackFromStored.entries()) {
        const arr = buckets.get(area)
        if (arr) arr.push(...items)
      }
    }

    const directionLookup = new Map<FengShuiAreaId, CompassDirection>()
    for (const [area, meta] of areasMeta.entries()) {
      directionLookup.set(area, meta.direction ?? 'unknown')
    }
    for (const entry of roomDirections) {
      if (entry.direction) {
        directionLookup.set(entry.area, entry.direction)
      }
    }

    return areaOrder.map((area) => {
      const meta = areasMeta.get(area)
      const label = meta?.label ?? FENG_SHUI_AREA_LABELS[area]
      const direction = directionLookup.get(area) ?? 'unknown'
      const items = buckets.get(area) ?? []
      const captured = direction !== 'unknown' || items.length > 0
      const isShared = isPartnerFlow ? true : false
      return {
        area,
        label,
        direction,
        recommendations: [...items],
        captured,
        isShared,
      }
    })
  }, [areaOrder, areasMeta, fallbackFromStored, recos, isPartnerFlow, roomDirections])

  const hasRecommendations = useMemo(
    () => groupedByArea.some((group) => group.recommendations.length > 0),
    [groupedByArea],
  )

  useEffect(() => {
    if (lastAutoGenerationKey.current !== null) return
    if (!onboardingSnapshot) return
    const hasStoredRecommendations = (recommendationsExistence && recommendationsExistence.hasAny) || hasRecommendations
    if (!hasStoredRecommendations) return
    const key = buildAutoGenerationKey(onboardingSnapshot)
    if (key) lastAutoGenerationKey.current = key
  }, [recommendationsExistence, hasRecommendations, onboardingSnapshot])

  const requestRecommendations = useCallback(
    async (input: FengShuiPromptInput) => {
      if (!baziSnapshot) return
      setLoading(true)
      setError(null)
      setRecos(null)
      setFlipped({})
      try {
        const uniqueAreas = Array.from(new Set<Room>(input.rooms.map((room) => room.area)))
        const requestAreas: Room[] = uniqueAreas.length > 0 ? uniqueAreas : Array.from(FENG_SHUI_AREAS)
        const result = await generate({
          areas: requestAreas,
          inputs: input,
          derivedSnapshot: baziSnapshot,
        })
        const validated = FengShuiInsights.parse(result)
        setRecos(validated)
      } catch (err: any) {
        const message = err instanceof Error ? err.message : 'Failed to generate recommendations'
        setError(message)
        throw err
      } finally {
        setLoading(false)
      }
    },
    [generate, baziSnapshot],
  )

  const handleOnboardingComplete = useCallback(async () => {
    if (!baziSnapshot) {
      throw new Error('Add your BaZi snapshot before finishing onboarding.')
    }
    const state = onboarding.state
    const promptInput = createPromptInputFromState(state)
    if (!promptInput) {
      throw new Error('Complete all required onboarding details before finishing.')
    }
    await requestRecommendations(promptInput)
    onboarding.actions.complete()
    lastAutoGenerationKey.current = buildAutoGenerationKey(state)
  }, [baziSnapshot, onboarding.state, onboarding.actions, requestRecommendations])

  useEffect(() => {
    if (!baziSnapshot) return
    if (!onboardingSnapshot) return
    if (!onboarding.selectors.hasCompleted) return
    if (showOnboarding) return
    const key = buildAutoGenerationKey(onboardingSnapshot)
    if (!key) return
    if (hasRecommendations) {
      lastAutoGenerationKey.current = key
      return
    }
    if (lastAutoGenerationKey.current === key) return
    const promptInput = createPromptInputFromState(onboardingSnapshot)
    if (!promptInput) return
    lastAutoGenerationKey.current = key
    void requestRecommendations(promptInput).catch(() => {
      // keep the key to avoid tight retry loops; new inputs will trigger again
    })
  }, [baziSnapshot, onboardingSnapshot, onboarding.selectors.hasCompleted, hasRecommendations, requestRecommendations, showOnboarding])

  const toggleFlip = (area: FengShuiAreaId) => {
    setFlipped((prev) => ({ ...prev, [area]: !prev[area] }))
  }

  return (
    <div className="max-w-4xl mx-auto p-6 flex flex-col gap-6">
      {showOnboarding ? (
        <FengShuiOnboardingModal
          controller={onboarding}
          onPartnerInvite={handlePartnerInvite}
          onComplete={handleOnboardingComplete}
        />
      ) : null}
      <Explainer storageKey="explainer:fengshui:v1">
        The world around you is an echo of the world within. By arranging your spaces with care, you invite balance to dwell beside you.
      </Explainer>

      {roomDirections.length > 0 ? (
        <div
          className="rounded-2xl border border-slate-200 bg-white/70 px-4 py-2 text-sm text-slate-600"
          data-testid="compass-indicator"
        >
          Room directions locked:{' '}
          {roomDirections
            .map((entry) => `${FENG_SHUI_AREA_LABELS[entry.area]} → ${DIRECTION_LABELS[entry.direction]}`)
            .join(', ')}
        </div>
      ) : null}

      {loading && !hasRecommendations ? (
        <Card>
          <Card.Body className="help-sage text-sm">Generating personalized Feng Shui guidance…</Card.Body>
        </Card>
      ) : null}

      {error ? (
        <Card>
          <Card.Body className="help-sage text-sm text-sage-error">
            {error}
          </Card.Body>
        </Card>
      ) : null}

      {hasRecommendations ? (
        <FengShuiCards
          groups={groupedByArea}
          flippedAreas={flipped}
          onToggle={toggleFlip}
          onOpenPromptBuilder={() => {
            /* noop */
          }}
        />
      ) : null}

      <div className="help-sage text-xs text-center">Safety: Guidance is general and not medical, financial, or psychological advice.</div>
    </div>
  )
}
