import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import Button from '../ui/button'
import type {
  FengShuiOnboardingStoredState,
  LivingSituation,
  OnboardingStep,
  PartnerDraft,
} from './useFengShuiOnboarding'
import { createDefaultPartnerDraft } from './useFengShuiOnboarding'
import CompassCaptureModal from './CompassCaptureModal'
import { COMPASS_DIRECTION_LABELS } from '../../lib/fengshui/compass'
import { FENG_SHUI_AREA_LABELS } from '../../lib/fengshui/constants'
import type { CompassDirection } from '../../lib/fengshui/constants'
import type { Room } from '../../lib/zod-schemas/fengshui'

export type PartnerInvitePayload = {
  email: string
  birthdate: string
  inviteType: 'fengshui'
  timezone: string
}

export type FengShuiOnboardingModalProps = {
  controller: {
    state: FengShuiOnboardingStoredState
    selectors: {
      isPartnerFlow: boolean
      hasCompassHeading: boolean
      hasCompleted: boolean
    }
    actions: {
      skip: () => void
      complete: () => void
      setLivingSituation: (value: LivingSituation) => void
      setStep: (step: OnboardingStep) => void
      updatePartner: (patch: Partial<PartnerDraft>) => void
      clearPartner: () => void
      setCompassHeading: (heading: number | null) => void
      setRoomHeading: (area: Room, payload: { heading: number; direction: CompassDirection }) => void
      clearRoomHeading: (area: Room) => void
    }
  }
  onPartnerInvite: (payload: PartnerInvitePayload) => Promise<void>
  onComplete?: () => Promise<void>
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const BIRTHDATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function FengShuiOnboardingModal({ controller, onPartnerInvite, onComplete }: FengShuiOnboardingModalProps) {
  const { state, selectors, actions } = controller
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [inviteLoading, setInviteLoading] = useState(false)
  const [activeRoomArea, setActiveRoomArea] = useState<Room | null>(null)
  const [completionError, setCompletionError] = useState<string | null>(null)
  const [completionLoading, setCompletionLoading] = useState(false)
  const wrapperRef = useRef<HTMLDivElement | null>(null)

  const partner = useMemo(() => state.partner ?? createDefaultPartnerDraft(), [state.partner])

  const handleHouseholdContinue = () => {
    if (state.livingSituation === 'partner') {
      if (!state.partner) actions.updatePartner({})
      actions.setStep('partner')
      return
    }
    actions.setStep('rooms')
  }

  const handleBackToHousehold = () => {
    actions.setStep('household')
  }

  const partnerFormValid = useMemo(() => {
    const trimmedEmail = partner.email.trim()
    const trimmedBirthdate = partner.birthdate.trim()
    return EMAIL_PATTERN.test(trimmedEmail) && BIRTHDATE_PATTERN.test(trimmedBirthdate)
  }, [partner.email, partner.birthdate])

  const handlePartnerSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!partnerFormValid) return
    setInviteError(null)
    setInviteLoading(true)
    void (async () => {
      try {
        await onPartnerInvite({
          email: partner.email.trim(),
          birthdate: partner.birthdate.trim(),
          inviteType: 'fengshui',
          timezone: partner.timezone,
        })
        actions.setStep('rooms')
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to send partner invite'
        setInviteError(message)
      } finally {
        setInviteLoading(false)
      }
    })()
  }

  const renderHouseholdStep = () => (
    <section aria-labelledby="living-situation-title" className="mb-6">
      <h3 id="living-situation-title" className="text-lg font-medium">
        Are you living alone or with a partner?
      </h3>
      <div className="mt-3 grid gap-3" role="radiogroup" aria-labelledby="living-situation-title">
        <label
          htmlFor="living-solo"
          className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm ${
            state.livingSituation === 'solo' ? 'border-slate-800 bg-slate-50' : 'border-slate-200 bg-white'
          }`}
        >
          <input
            id="living-solo"
            type="radio"
            name="livingSituation"
            value="solo"
            checked={state.livingSituation === 'solo'}
            onChange={() => actions.setLivingSituation('solo')}
          />
          <div>
            <div className="font-medium">Living solo</div>
            <div className="text-slate-600">We will focus on harmonising your own qi flow.</div>
          </div>
        </label>

        <label
          htmlFor="living-partner"
          className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm ${
            state.livingSituation === 'partner' ? 'border-slate-800 bg-slate-50' : 'border-slate-200 bg-white'
          }`}
        >
          <input
            id="living-partner"
            type="radio"
            name="livingSituation"
            value="partner"
            checked={state.livingSituation === 'partner'}
            onChange={() => actions.setLivingSituation('partner')}
          />
          <div>
            <div className="font-medium">With a partner</div>
            <div className="text-slate-600">Deepen the resonance between both of you and invite shared balance.</div>
          </div>
        </label>
      </div>

      {state.livingSituation === 'partner' ? (
        <p
          className="mt-3 rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-700"
          data-testid="fengshui-partner-help"
        >
          Partner guidance includes shared BaZi insights and a companion invite so they can add their own details.
        </p>
      ) : null}

      <div className="mt-6 flex justify-end gap-3">
        <Button variant="ghost" onClick={actions.skip}>
          Skip
        </Button>
        <Button onClick={handleHouseholdContinue}>
          Continue
        </Button>
      </div>
    </section>
  )

  const renderPartnerStep = () => (
    <form className="flex flex-col gap-4" onSubmit={handlePartnerSubmit} aria-labelledby="partner-form-title">
      <div className="flex items-center justify-between">
        <h3 id="partner-form-title" className="text-lg font-medium">
          Partner details
        </h3>
        <Button type="button" variant="ghost" onClick={handleBackToHousehold}>
          Back
        </Button>
      </div>
      <p className="help-sage text-sm">
        Sage will send a companion invite so you and your partner can work towards a better environment together.
      </p>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-slate-700">Partner email</span>
        <input
          type="email"
          value={partner.email}
          onChange={(event) => actions.updatePartner({ email: event.target.value })}
          required
          className="rounded-2xl border border-slate-200 px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-slate-700">Birth date</span>
        <input
          type="date"
          value={partner.birthdate}
          onChange={(event) => actions.updatePartner({ birthdate: event.target.value })}
          required
          className="rounded-2xl border border-slate-200 px-3 py-2"
        />
      </label>
      {inviteError ? (
        <div role="alert" className="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {inviteError}
        </div>
      ) : null}

      <div className="mt-2 flex justify-end gap-3">
        <Button type="button" variant="ghost" onClick={handleBackToHousehold}>
          Back
        </Button>
        <Button type="submit" disabled={!partnerFormValid || inviteLoading}>
          {inviteLoading ? 'Sending…' : 'Send Invite & Continue'}
        </Button>
      </div>
    </form>
  )

  const renderRoomsStep = () => (
    <section className="flex flex-col gap-4" aria-labelledby="rooms-step-title">
      <div className="flex items-center justify-between">
        <h3 id="rooms-step-title" className="text-lg font-medium">
          Room & compass setup
        </h3>
        <Button type="button" variant="ghost" onClick={() => actions.setStep('household')}>
          Restart
        </Button>
      </div>
      <p className="help-sage text-sm">
        Capture the facing direction for each room that matters most. Sage translates these into Feng Shui compass sectors when crafting your guidance.
      </p>
      <ul className="grid gap-3" aria-label="Room directions">
        {state.rooms.map((room) => {
          const directionLabel = room.direction ? COMPASS_DIRECTION_LABELS[room.direction] : 'Direction pending'
          const areaLabel = FENG_SHUI_AREA_LABELS[room.area] ?? room.area
          return (
            <li
              key={room.area}
              className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-800">{areaLabel}</p>
                  <p className="text-sm text-slate-600">{directionLabel}</p>
                </div>
                <div className="flex gap-2">
                  {room.direction ? (
                    <Button type="button" variant="ghost" onClick={() => actions.clearRoomHeading(room.area)}>
                      Clear
                    </Button>
                  ) : null}
                  <Button type="button" onClick={() => setActiveRoomArea(room.area)}>
                    {room.direction ? 'Recalibrate' : 'Capture direction'}
                  </Button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      {selectors.hasCompassHeading ? (
        <div
          className="rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-700"
          data-testid="room-direction-summary"
        >
          {state.rooms
            .filter((room) => room.direction)
            .map((room) => `${FENG_SHUI_AREA_LABELS[room.area] ?? room.area} → ${COMPASS_DIRECTION_LABELS[room.direction!]}`)
            .join(' • ')}
        </div>
      ) : (
        <span className="text-sm text-slate-500" data-testid="room-direction-summary">
          Direction capture pending
        </span>
      )}
      <div className="flex flex-col gap-2 items-end">
        {completionError ? (
          <div role="alert" className="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">
            {completionError}
          </div>
        ) : null}
        <Button
          onClick={async () => {
            if (completionLoading) return
            setCompletionError(null)
            setCompletionLoading(true)
            try {
              if (onComplete) {
                await onComplete()
              } else {
                actions.complete()
              }
            } catch (err: any) {
              const message = err?.message || 'Failed to finish onboarding. Please review your inputs.'
              setCompletionError(message)
            } finally {
              setCompletionLoading(false)
            }
          }}
          disabled={completionLoading}
        >
          {completionLoading ? 'Finishing…' : 'Finish'}
        </Button>
      </div>
    </section>
  )

  let body = renderRoomsStep()
  if (state.step === 'household') body = renderHouseholdStep()
  else if (state.step === 'partner') body = renderPartnerStep()

  useEffect(() => {
    if (typeof document === 'undefined') return
    const node = wrapperRef.current
    if (!node) return
    const duplicates = Array.from(document.querySelectorAll('[data-fengshui-onboarding-modal="true"]'))
    for (const duplicate of duplicates) {
      if (duplicate !== node && duplicate.parentElement) {
        duplicate.parentElement.removeChild(duplicate)
      }
    }
  }, [])

  return (
    <>
      <div
        ref={wrapperRef}
        data-fengshui-onboarding-modal="true"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fengshui-onboarding-title"
          className="max-w-xl w-full rounded-3xl bg-white p-6 shadow-xl"
        >
          <header className="mb-4">
            <h2 id="fengshui-onboarding-title" className="text-2xl font-semibold">
              Feng Shui Onboarding
            </h2>
            <p className="help-sage mt-2 text-sm">
              Take a short moment to tell Sage about your household, rooms, and intentions so your guidance is tailored to the flow of your life.
            </p>
          </header>
          {body}
        </div>
      </div>

      {activeRoomArea ? (
        <CompassCaptureModal
          isOpen
          onClose={() => setActiveRoomArea(null)}
          onLock={({ heading, direction }) => {
            actions.setRoomHeading(activeRoomArea, { heading, direction })
            setActiveRoomArea(null)
          }}
        />
      ) : null}
    </>
  )
}

export default FengShuiOnboardingModal
