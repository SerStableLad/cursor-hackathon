import { type FormEvent, useEffect, useMemo, useState } from 'react'
import Input, { FormField, InputDate, InputTime } from '../ui/input'
import Select from '../ui/select'
import Button from '../ui/button'
import type { Room } from '../../lib/zod-schemas/fengshui'
import { FENG_SHUI_AREA_LABELS } from '../../lib/fengshui/constants'
import type { LivingSituation } from './useFengShuiOnboarding'

export type PersonDraft = {
  name: string
  birthdate: string
  birthTime?: string
  gender: 'female' | 'male' | 'nonbinary' | 'preferNotToSay'
  timezone: string
}

export type FengShuiPromptBuilderDraft = {
  plan: 'free' | 'premium'
  livingSituation: LivingSituation
  partner: PersonDraft | null
  rooms: Array<{
    area: Room
    heading?: number
    label?: string
  }>
  focusAreas: string[]
  challenges: string[]
  notes?: string
}

type FengShuiPromptBuilderFormProps = {
  initialValue: FengShuiPromptBuilderDraft
  onChange?: (draft: FengShuiPromptBuilderDraft) => void
  onSubmit?: (draft: FengShuiPromptBuilderDraft) => void
  mode?: 'form' | 'wizard'
}

type PersonFieldsProps = {
  idPrefix: string
  labels: {
    name: string
    birthdate: string
    birthTime: string
    gender: string
    timezone: string
  }
  person: PersonDraft
  disabled?: boolean
  onFieldChange: <K extends keyof PersonDraft>(key: K, value: PersonDraft[K]) => void
}

function PersonFields({ idPrefix, labels, person, disabled, onFieldChange }: PersonFieldsProps) {
  return (
    <>
      <FormField
        label={labels.name}
        input={
          <Input
            name={`${idPrefix}Name`}
            value={person.name}
            onChange={(event) => onFieldChange('name', event.target.value)}
            disabled={disabled}
          />
        }
      />
      <FormField
        label={labels.birthdate}
        input={
          <InputDate
            name={`${idPrefix}Birthdate`}
            value={person.birthdate}
            onChange={(event) => onFieldChange('birthdate', event.target.value)}
            disabled={disabled}
          />
        }
      />
      <FormField
        label={labels.birthTime}
        input={
          <InputTime
            name={`${idPrefix}BirthTime`}
            value={person.birthTime ?? ''}
            onChange={(event) => onFieldChange('birthTime', event.target.value)}
            disabled={disabled}
          />
        }
      />
      <FormField
        label={labels.gender}
        input={
          <Select
            name={`${idPrefix}Gender`}
            value={person.gender}
            onChange={(event) => onFieldChange('gender', event.target.value as PersonDraft['gender'])}
            disabled={disabled}
          >
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="nonbinary">Non-binary</option>
            <option value="preferNotToSay">Prefer not to say</option>
          </Select>
        }
      />
      <FormField
        label={labels.timezone}
        input={
          <Input
            name={`${idPrefix}Timezone`}
            value={person.timezone}
            onChange={(event) => onFieldChange('timezone', event.target.value)}
            disabled={disabled}
          />
        }
      />
    </>
  )
}

function createEmptyPartner(timezone: string): PersonDraft {
  return {
    name: '',
    birthdate: '',
    birthTime: '',
    gender: 'preferNotToSay',
    timezone,
  }
}

function cloneDraft(initial: FengShuiPromptBuilderDraft): FengShuiPromptBuilderDraft {
  return {
    plan: 'free',
    livingSituation: initial.livingSituation,
    partner: initial.partner ? { ...initial.partner } : null,
    rooms: initial.rooms.map((room) => ({ ...room })),
    focusAreas: [...initial.focusAreas],
    challenges: [...initial.challenges],
    notes: initial.notes ?? '',
  }
}

function buildSubmissionPayload(draft: FengShuiPromptBuilderDraft): FengShuiPromptBuilderDraft {
  const rooms = draft.rooms.map((room) => {
    const payload: FengShuiPromptBuilderDraft['rooms'][number] = { area: room.area }
    if (typeof room.heading === 'number' && !Number.isNaN(room.heading)) {
      payload.heading = room.heading
    }
    if (room.label) {
      payload.label = room.label
    }
    return payload
  })

  return {
    plan: 'free',
    livingSituation: draft.livingSituation,
    partner: draft.livingSituation === 'partner' && draft.partner ? { ...draft.partner } : null,
    rooms,
    focusAreas: [...draft.focusAreas],
    challenges: [...draft.challenges],
    notes: draft.notes ?? '',
  }
}

function FengShuiPromptBuilderForm({ initialValue, onChange, onSubmit, mode = 'form' }: FengShuiPromptBuilderFormProps) {
  const [draft, setDraft] = useState(() => cloneDraft(initialValue))
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [wizardStepIndex, setWizardStepIndex] = useState(0)

  const isWizard = mode === 'wizard'
  const partnerDisabled = draft.livingSituation !== 'partner'
  const partnerDraft = useMemo(() => draft.partner ?? createEmptyPartner('UTC'), [draft.partner])

  const updateDraft = (updater: (prev: FengShuiPromptBuilderDraft) => FengShuiPromptBuilderDraft) => {
    setDraft((prev) => {
      const next = updater(prev)
      onChange?.(next)
      return next
    })
  }

  const handlePartnerChange = <K extends keyof PersonDraft>(key: K, value: PersonDraft[K]) => {
    updateDraft((prev) => ({
      ...prev,
      partner: { ...(prev.partner ?? createEmptyPartner('UTC')), [key]: value },
    }))
  }

  const handleRoomHeadingChange = (area: Room, value: string) => {
    updateDraft((prev) => ({
      ...prev,
      rooms: prev.rooms.map((room) => {
        if (room.area !== area) return room
        if (value.trim() === '') {
          const { heading: _heading, ...rest } = room
          return { ...rest }
        }
        const parsed = Number(value)
        if (Number.isNaN(parsed)) {
          const { heading: _heading, ...rest } = room
          return { ...rest }
        }
        const clamped = Math.max(0, Math.min(360, Math.round(parsed)))
        return { ...room, heading: clamped }
      }),
    }))
  }

  const hasRoomHeading = useMemo(() => draft.rooms.some((room) => typeof room.heading === 'number' && !Number.isNaN(room.heading)), [draft.rooms])
  const validation = useMemo(() => ({
    rooms: hasRoomHeading ? undefined : 'Add at least one room direction before building the prompt.',
  }), [hasRoomHeading])
  const isSubmitDisabled = Boolean(validation.rooms)

  const renderPartnerFields = () => (
    <PersonFields
      idPrefix="partner"
      labels={{
        name: 'Partner name',
        birthdate: 'Partner birth date',
        birthTime: 'Partner birth time',
        gender: 'Partner gender',
        timezone: 'Partner timezone',
      }}
      person={partnerDraft}
      onFieldChange={handlePartnerChange}
      disabled={partnerDisabled}
    />
  )

  const renderRoomsBody = () => (
    <>
      <p className="help-sage text-sm">
        Tell Sage which rooms matter most and the compass heading you captured for each. This helps align guidance to your home’s energy flow.
      </p>
      {draft.rooms.map((room) => {
        const label = FENG_SHUI_AREA_LABELS[room.area] ?? room.area
        const headingValue = typeof room.heading === 'number' && Number.isFinite(room.heading) ? String(room.heading) : ''
        return (
          <FormField
            key={room.area}
            label={`${label} heading (°)`}
            input={
              <Input
                type="number"
                name={`room-${room.area}-heading`}
                min={0}
                max={360}
                value={headingValue}
                onChange={(event) => handleRoomHeadingChange(room.area, event.target.value)}
              />
            }
          />
        )
      })}
      {validation.rooms ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {validation.rooms}
        </div>
      ) : null}
    </>
  )

  const handleLivingSituationChange = (value: LivingSituation) => {
    updateDraft((prev) => {
      if (prev.livingSituation === value) return prev
      if (value === 'solo') {
        return {
          ...prev,
          livingSituation: value,
          partner: null,
        }
      }
      return {
        ...prev,
        livingSituation: value,
        partner: prev.partner ?? createEmptyPartner('UTC'),
      }
    })
  }

  const renderLivingSituationFields = () => (
    <div className="flex flex-col gap-3" role="radiogroup" aria-labelledby="fengshui-living-heading">
      <FormField
        label="Are you living alone or with a partner?"
        input={
          <div className="flex flex-col gap-3" id="fengshui-living-heading">
            <label className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm ${draft.livingSituation === 'solo' ? 'border-slate-800 bg-slate-50' : 'border-slate-200 bg-white'}`}>
              <input
                type="radio"
                name="livingSituation"
                value="solo"
                checked={draft.livingSituation === 'solo'}
                onChange={() => handleLivingSituationChange('solo')}
              />
              <div>
                <div className="font-medium">Living solo</div>
                <div className="text-slate-600">We will focus on harmonising your own qi flow.</div>
              </div>
            </label>
            <label className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm ${draft.livingSituation === 'partner' ? 'border-slate-800 bg-slate-50' : 'border-slate-200 bg-white'}`}>
              <input
                type="radio"
                name="livingSituation"
                value="partner"
                checked={draft.livingSituation === 'partner'}
                onChange={() => handleLivingSituationChange('partner')}
              />
              <div>
                <div className="font-medium">With a partner</div>
                <div className="text-slate-600">We will weave recommendations that support both of you.</div>
              </div>
            </label>
          </div>
        }
      />
    </div>
  )

  type WizardStep = {
    id: 'living' | 'partner' | 'rooms'
    title: string
    render: (titleId: string) => JSX.Element
  }

  const wizardSteps: WizardStep[] = isWizard
    ? [
        {
          id: 'living',
          title: 'Household setup',
          render: () => (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-slate-600">
                Tell Sage who shares the space so partner insights unlock automatically when needed.
              </p>
              {renderLivingSituationFields()}
            </div>
          ),
        },
        ...(draft.livingSituation === 'partner'
          ? [
              {
                id: 'partner' as const,
                title: 'Partner profile',
                render: () => (
                  <div className="flex flex-col gap-4">
                    <p className="text-sm text-slate-600">
                      Share your partner’s details so recommendations harmonise both of you.
                    </p>
                    <div className="grid gap-4 md:grid-cols-2">{renderPartnerFields()}</div>
                  </div>
                ),
              },
            ]
          : []),
        {
          id: 'rooms',
          title: 'Rooms & compass directions',
          render: () => (
            <div className="flex flex-col gap-4">{renderRoomsBody()}</div>
          ),
        },
      ]
    : []

  const wizardStepCount = wizardSteps.length
  useEffect(() => {
    if (!isWizard) return
    if (wizardStepCount === 0) {
      if (wizardStepIndex !== 0) setWizardStepIndex(0)
      return
    }
    if (wizardStepIndex >= wizardStepCount) {
      setWizardStepIndex(wizardStepCount - 1)
    }
  }, [isWizard, wizardStepCount, wizardStepIndex])

  const goPreviousStep = () => {
    setWizardStepIndex((prev) => Math.max(0, prev - 1))
  }

  const goNextStep = () => {
    if (wizardStepCount === 0) return
    setWizardStepIndex((prev) => Math.min(prev + 1, wizardStepCount - 1))
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitDisabled || isSubmitting) return
    const payload = buildSubmissionPayload(draft)
    setSubmitError(null)
    setIsSubmitting(true)
    try {
      const maybe = onSubmit?.(payload)
      Promise.resolve(maybe)
        .catch((error) => {
          const message = error instanceof Error ? error.message : 'Failed to build prompt'
          setSubmitError(message)
        })
        .finally(() => {
          setIsSubmitting(false)
        })
    } catch (error) {
      setIsSubmitting(false)
      setSubmitError(error instanceof Error ? error.message : 'Failed to build prompt')
    }
  }

  if (isWizard) {
    const currentStep = wizardSteps[wizardStepIndex] ?? wizardSteps[wizardStepCount - 1]
    const headingId = 'prompt-builder-step-title'
    const isFinalStep = currentStep?.id === 'rooms'

    return (
      <form className="flex flex-col gap-6" onSubmit={handleSubmit} aria-labelledby={headingId}>
        <div className="text-sm text-slate-500">
          Step {wizardStepCount === 0 ? 0 : Math.min(wizardStepIndex + 1, wizardStepCount)} of {wizardStepCount}
        </div>
        <h3 id={headingId} className="text-xl font-medium">
          {currentStep?.title ?? 'Prompt Builder'}
        </h3>
        <div className="flex flex-col gap-4">
          {currentStep ? currentStep.render(headingId) : null}
        </div>
        {submitError ? (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {submitError}
          </div>
        ) : null}
        <div className="flex justify-between gap-3">
          <Button type="button" variant="ghost" onClick={goPreviousStep} disabled={wizardStepIndex === 0 || wizardStepCount === 0}>
            Back
          </Button>
          {isFinalStep ? (
            <Button type="submit" disabled={isSubmitDisabled || isSubmitting}>
              {isSubmitting ? 'Building…' : 'Build Prompt'}
            </Button>
          ) : (
            <Button type="button" onClick={goNextStep}>
              Next
            </Button>
          )}
        </div>
      </form>
    )
  }

  return (
    <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
      <section aria-labelledby="fengshui-living-heading" className="flex flex-col gap-3">
        <h3 id="fengshui-living-heading" className="text-lg font-medium">
          Household setup
        </h3>
        {renderLivingSituationFields()}
      </section>

      {draft.livingSituation === 'partner' ? (
        <section aria-labelledby="fengshui-partner-heading" className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2 flex items-center justify-between">
            <h3 id="fengshui-partner-heading" className="text-lg font-medium">
              Partner profile
            </h3>
          </div>

          {renderPartnerFields()}
        </section>
      ) : null}

      <section className="grid gap-4" aria-labelledby="fengshui-rooms-heading">
        <h3 id="fengshui-rooms-heading" className="text-lg font-medium">
          Rooms & compass directions
        </h3>
        {renderRoomsBody()}
      </section>

      {submitError ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {submitError}
        </div>
      ) : null}

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={isSubmitDisabled || isSubmitting}
          data-testid="prompt-builder-submit"
        >
          {isSubmitting ? 'Building…' : 'Build Prompt'}
        </Button>
      </div>
    </form>
  )
}

export default FengShuiPromptBuilderForm
