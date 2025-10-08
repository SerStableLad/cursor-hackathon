import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  readJSON,
  readString,
  remove,
  writeJSON,
  writeString,
  type LogMethod,
} from '../../lib/storage/safeStorage'
import { headingToDirection } from '../../lib/fengshui/compass'
import type { CompassDirection } from '../../lib/fengshui/constants'
import type { Room } from '../../lib/zod-schemas/fengshui'

export const ONBOARDING_FLAG_KEY = 'fengshui:onboarding:v2'
const ONBOARDING_STATE_KEY = 'fengshui:onboarding:v2:state'
const ONBOARDING_COMPLETED_KEY = 'fengshui:onboarding:v2:completed'

const LEGACY_ONBOARDING_FLAG_KEY = 'fengshui:onboarding:v1'
const LEGACY_ONBOARDING_STATE_KEY = 'fengshui:onboarding:v1:state'
const LEGACY_ONBOARDING_COMPLETED_KEY = 'fengshui:onboarding:v1:completed'

export type LivingSituation = 'solo' | 'partner'
export type OnboardingStep = 'household' | 'partner' | 'rooms' | 'goals' | 'compass' | 'summary'

export type PartnerDraft = {
  name: string
  email: string
  birthdate: string
  birthTime?: string
  gender: 'female' | 'male' | 'nonbinary' | 'preferNotToSay'
  timezone: string
}

export type RoomDraft = {
  area: Room
  heading?: number
  label?: string
  direction?: CompassDirection
}

export type FengShuiOnboardingStoredState = {
  livingSituation: LivingSituation
  step: OnboardingStep
  partner: PartnerDraft | null
  rooms: RoomDraft[]
  focusAreas: string[]
  challenges: string[]
  compassHeading?: number
}

export type FengShuiOnboardingOptions = {
  onChange?: (state: FengShuiOnboardingStoredState) => void
  logger?: LogMethod
}

function getDefaultTimezone(): string {
  if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (tz) return tz
    } catch {
      // ignore and fall back below
    }
  }
  return 'Asia/Shanghai'
}

const DEFAULT_PARTNER: PartnerDraft = {
  name: '',
  email: '',
  birthdate: '',
  birthTime: undefined,
  gender: 'preferNotToSay',
  timezone: getDefaultTimezone(),
}

export function createDefaultPartnerDraft(): PartnerDraft {
  return { ...DEFAULT_PARTNER }
}

const DEFAULT_ROOMS: RoomDraft[] = [
  { area: 'entrance' },
  { area: 'bedroom' },
  { area: 'kitchen' },
  { area: 'study' },
]

export const DEFAULT_ONBOARDING_STATE: FengShuiOnboardingStoredState = {
  livingSituation: 'solo',
  step: 'household',
  partner: null,
  rooms: DEFAULT_ROOMS.map((room) => ({ ...room })),
  focusAreas: [],
  challenges: [],
  compassHeading: undefined,
}

function normalizeRooms(raw: unknown): RoomDraft[] {
  const provided = new Map<Room, RoomDraft>()
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') continue
      const area = (entry as RoomDraft).area
      if (typeof area !== 'string') continue
      const typedArea = area as Room
      const headingRaw = (entry as RoomDraft).heading
      const heading = headingRaw == null ? undefined : clampHeading(Number(headingRaw))
      const direction = (entry as RoomDraft).direction ?? (heading != null ? headingToDirection(heading) : undefined)
      const label = (entry as RoomDraft).label ?? undefined
      provided.set(typedArea, { area: typedArea, heading, direction, label })
    }
  }

  return DEFAULT_ROOMS.map((room) => {
    const existing = provided.get(room.area)
    if (existing) {
      return { area: room.area, heading: existing.heading, direction: existing.direction, label: existing.label }
    }
    return { ...room }
  })
}

function mergeWithDefaults(raw: Partial<FengShuiOnboardingStoredState> | null): FengShuiOnboardingStoredState {
  if (!raw) {
    return {
      ...DEFAULT_ONBOARDING_STATE,
      rooms: DEFAULT_ROOMS.map((room) => ({ ...room })),
    }
  }
  const partner = raw.partner ? { ...DEFAULT_PARTNER, ...raw.partner } : null
  return {
    ...DEFAULT_ONBOARDING_STATE,
    ...raw,
    partner,
    rooms: normalizeRooms(raw.rooms),
    focusAreas: Array.isArray(raw.focusAreas) ? [...raw.focusAreas] : [],
    challenges: Array.isArray(raw.challenges) ? [...raw.challenges] : [],
  }
}

function loadStoredState(logger?: LogMethod): FengShuiOnboardingStoredState {
  const stored = readJSON<Partial<FengShuiOnboardingStoredState> | null>(ONBOARDING_STATE_KEY, null, logger)
  if (stored) {
    return mergeWithDefaults(stored)
  }

  const legacy = readJSON<Partial<FengShuiOnboardingStoredState> | null>(LEGACY_ONBOARDING_STATE_KEY, null, logger)
  if (legacy) {
    const migrated = mergeWithDefaults(legacy)
    persistState(migrated, logger)
    remove(LEGACY_ONBOARDING_STATE_KEY, logger)
    return migrated
  }

  return mergeWithDefaults(null)
}

function persistState(next: FengShuiOnboardingStoredState, logger?: LogMethod) {
  writeJSON(ONBOARDING_STATE_KEY, next, logger)
  remove(LEGACY_ONBOARDING_STATE_KEY, logger)
  return next
}

function clampHeading(value: number): number {
  if (!Number.isFinite(value)) return 0
  if (value < 0) return 0
  if (value > 360) return 360
  return Math.round(value)
}

export function useFengShuiOnboarding(options: FengShuiOnboardingOptions = {}) {
  const { onChange, logger } = options
  const [hydrated, setHydrated] = useState(false)
  const [dismissed, setDismissed] = useState(() => typeof window === 'undefined')
  const [completed, setCompleted] = useState(false)
  const [state, setState] = useState<FengShuiOnboardingStoredState>(() => ({ ...DEFAULT_ONBOARDING_STATE }))

  useEffect(() => {
    if (typeof window === 'undefined') return
    const skippedFlag =
      readString(ONBOARDING_FLAG_KEY, logger) === '1' || readString(LEGACY_ONBOARDING_FLAG_KEY, logger) === '1'
    const completedFlag =
      readString(ONBOARDING_COMPLETED_KEY, logger) === '1' ||
      readString(LEGACY_ONBOARDING_COMPLETED_KEY, logger) === '1'

    if (skippedFlag) {
      writeString(ONBOARDING_FLAG_KEY, '1', logger)
      remove(LEGACY_ONBOARDING_FLAG_KEY, logger)
    }

    if (completedFlag) {
      writeString(ONBOARDING_COMPLETED_KEY, '1', logger)
      remove(LEGACY_ONBOARDING_COMPLETED_KEY, logger)
    }

    setDismissed(skippedFlag)
    setCompleted(completedFlag)
    const loaded = loadStoredState(logger)
    setState(loaded)
    if (onChange) onChange(loaded)
    setHydrated(true)
  }, [logger, onChange])

  const updateState = useCallback((updater: (prev: FengShuiOnboardingStoredState) => FengShuiOnboardingStoredState) => {
    setState((prev) => {
      const next = persistState(updater(prev), logger)
      if (onChange) onChange(next)
      return next
    })
  }, [logger, onChange])

  const skip = useCallback(() => {
    writeString(ONBOARDING_FLAG_KEY, '1', logger)
    remove(LEGACY_ONBOARDING_FLAG_KEY, logger)
    setDismissed(true)
    setCompleted(false)
  }, [logger])

  const complete = useCallback(() => {
    writeString(ONBOARDING_FLAG_KEY, '1', logger)
    writeString(ONBOARDING_COMPLETED_KEY, '1', logger)
    remove(LEGACY_ONBOARDING_FLAG_KEY, logger)
    remove(LEGACY_ONBOARDING_COMPLETED_KEY, logger)
    setCompleted(true)
    setDismissed(true)
  }, [logger])

  const reopen = useCallback(() => {
    remove(ONBOARDING_FLAG_KEY, logger)
    remove(ONBOARDING_COMPLETED_KEY, logger)
    remove(LEGACY_ONBOARDING_FLAG_KEY, logger)
    remove(LEGACY_ONBOARDING_COMPLETED_KEY, logger)
    setDismissed(false)
    setCompleted(false)
    updateState((prev) => ({ ...prev, step: 'household' }))
  }, [logger, updateState])

  const setLivingSituation = useCallback((livingSituation: LivingSituation) => {
    updateState((prev) => {
      if (prev.livingSituation === livingSituation) return prev
      const next: FengShuiOnboardingStoredState = {
        ...prev,
        livingSituation,
      }
      if (livingSituation === 'solo' && prev.step === 'partner') {
        next.step = 'rooms'
      }
      if (livingSituation === 'solo') {
        next.partner = null
      }
      return next
    })
  }, [updateState])

  const setStep = useCallback((step: OnboardingStep) => {
    updateState((prev) => {
      if (prev.step === step) return prev
      return { ...prev, step }
    })
  }, [updateState])

  const updatePartner = useCallback((patch: Partial<PartnerDraft>) => {
    updateState((prev) => {
      const partner = prev.partner ? { ...prev.partner } : createDefaultPartnerDraft()
      const nextPartner = { ...partner, ...patch }
      return { ...prev, partner: nextPartner }
    })
  }, [updateState])

  const clearPartner = useCallback(() => {
    updateState((prev) => ({ ...prev, partner: null }))
  }, [updateState])

  const setCompassHeading = useCallback((heading: number | null) => {
    updateState((prev) => {
      const normalized = heading == null ? undefined : clampHeading(heading)
      if (prev.compassHeading === normalized) return prev
      const next = { ...prev }
      if (normalized === undefined) delete next.compassHeading
      else next.compassHeading = normalized
      return next
    })
  }, [updateState])

  const setRoomHeading = useCallback(
    (area: Room, payload: { heading: number; direction: CompassDirection }) => {
      updateState((prev) => {
        const normalizedHeading = clampHeading(payload.heading)
        const nextRooms = prev.rooms.length > 0 ? prev.rooms.map((room) => {
          if (room.area !== area) return room
          return { ...room, heading: normalizedHeading, direction: payload.direction }
        }) : [{ area, heading: normalizedHeading, direction: payload.direction }]
        return {
          ...prev,
          rooms: nextRooms,
          compassHeading: normalizedHeading,
        }
      })
    },
    [updateState],
  )

  const clearRoomHeading = useCallback((area: Room) => {
    updateState((prev) => {
      const nextRooms = prev.rooms.map((room) => {
        if (room.area !== area) return room
        const clone = { ...room }
        delete clone.heading
        delete clone.direction
        return clone
      })
      const hasRemainingHeading = nextRooms.some((room) => typeof room.heading === 'number')
      const nextState: FengShuiOnboardingStoredState = { ...prev, rooms: nextRooms }
      if (!hasRemainingHeading) delete nextState.compassHeading
      return nextState
    })
  }, [updateState])

  const showOnboarding = useMemo(() => hydrated && !dismissed, [hydrated, dismissed])

  const selectors = useMemo(
    () => ({
      isPartnerFlow: state.livingSituation === 'partner',
      hasCompassHeading: state.rooms.some((room) => typeof room.heading === 'number'),
      hasCompleted: completed,
    }),
    [completed, state.rooms, state.livingSituation],
  )

  const actions = useMemo(
    () => ({
      skip,
      complete,
      reopen,
      setLivingSituation,
      setStep,
      updatePartner,
      clearPartner,
      setCompassHeading,
      setRoomHeading,
      clearRoomHeading,
    }),
    [clearPartner, clearRoomHeading, complete, reopen, setCompassHeading, setLivingSituation, setRoomHeading, setStep, skip, updatePartner],
  )

  return {
    state,
    showOnboarding,
    selectors,
    actions,
    hasCompleted: completed,
    skip,
    complete,
    reopen,
    setLivingSituation,
    setStep,
    updatePartner,
    clearPartner,
    setCompassHeading,
    setRoomHeading,
    clearRoomHeading,
  }
}
