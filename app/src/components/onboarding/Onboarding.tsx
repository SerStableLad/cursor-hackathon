import { useEffect, useMemo, useState } from 'react'
import Card from '@/components/ui/card'
import Button from '@/components/ui/button'
import Input, { FormField, InputDate, InputTime } from '@/components/ui/input'
import { computeDerivedSnapshot } from '@/lib/bazi-engine/snapshot'
import Explainer from '@/components/patterns/Explainer'
import { useDerivedSnapshot } from '@/contexts/DerivedSnapshotContext'
import { useAction, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import ProgressSteps from './ProgressSteps'
import { useNoAuth } from '@/lib/noauth'
import { pushPath, replacePath } from '@/lib/navigation'
import { hashObject, hashString } from '@/lib/hash'

export default function Onboarding() {
  const { snapshot, setSnapshot } = useDerivedSnapshot()
  const noAuth = useNoAuth()
  const [surname, setSurname] = useState('')
  const [givenName, setGivenName] = useState('')
  const [birthDate, setBirthDate] = useState('') // YYYY-MM-DD
  const [birthTime, setBirthTime] = useState('') // HH:mm
  const [error, setError] = useState<string | null>(null)
  const [accuracy, setAccuracy] = useState<'full' | 'partial' | null>(null)
  const [snapshotObj, setSnapshotObj] = useState<any>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const generateSnapshot = useAction(api.aiSnapshot.generate)
  const hasSnapshot = useQuery(api.snapshots.hasSnapshot, noAuth ? 'skip' : {}) as boolean | undefined

  const canCompute = surname && givenName && /^\d{4}-\d{2}-\d{2}$/.test(birthDate)
  const hashedBirth = useMemo(() => {
    if (!canCompute) return null
    const trimmedTime = birthTime?.trim()
    return {
      surname: hashString(surname.trim()),
      givenName: hashString(givenName.trim()),
      birthDate: hashString(birthDate),
      birthTime: trimmedTime ? hashString(trimmedTime) : undefined,
    }
  }, [surname, givenName, birthDate, birthTime, canCompute])

  const nameValid = /^[\u4e00-\u9fff]{1,2}$/.test(surname)
  const givenValid = /^[\u4e00-\u9fff]+$/.test(givenName)
  const birthValid = /^\d{4}-\d{2}-\d{2}$/.test(birthDate)
  const nameStepComplete = nameValid && givenValid
  const birthStepComplete = nameStepComplete && birthValid
  const snapshotStepComplete = birthStepComplete && !!accuracy
  const completedCount = snapshotStepComplete ? 3 : birthStepComplete ? 2 : nameStepComplete ? 1 : 0
  const activeIndex = snapshotStepComplete ? 2 : birthStepComplete ? 1 : 0
  const accuracyLabel = birthStepComplete ? accuracy : null

  const handleCompute = () => {
    setError(null)
    setSubmitError(null)
    try {
      const fullName = `${surname}${givenName}`
      const snap = computeDerivedSnapshot({
        name: fullName,
        birthISODate: birthDate,
        birthISOTime: birthTime ? `${birthTime}:00Z` : undefined,
        timezone: 'UTC',
        options: { surnameLength: (surname.length === 2 ? 2 : 1) },
      })
      setSnapshotObj(snap as any)
      setAccuracy(snap.accuracy)
      if (noAuth) {
        const localHash = hashObject({
          surname: surname.trim(),
          givenName: givenName.trim(),
          birthDate,
          birthTime: birthTime || null,
        })
        setSnapshot({
          version: 'v3',
          snapshotHash: `local:${localHash}`,
          bazi: snap as any,
          ziwei: snapshot?.ziwei ?? null,
          provenance: {
            llmVersion: 'local',
            generatedAt: Date.now(),
          },
        })
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to compute snapshot')
      setAccuracy(null)
      if (noAuth) {
        setSnapshot(null)
      }
      setSnapshotObj(null)
    }
  }

  useEffect(() => {
    // Auto-compute when fields are valid
    if (canCompute) handleCompute()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surname, givenName, birthDate, birthTime])

  const handleProceed = async (): Promise<boolean> => {
    if (!accuracyLabel || !snapshotObj) return false
    if (noAuth) {
      return true
    }
    if (!hashedBirth) {
      setSubmitError('Missing birth details for hashing.')
      return false
    }
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const result = (await generateSnapshot({
        hashedBirth,
        baziData: snapshotObj,
      } as any)) as {
        snapshotHash: string
        baziData?: any
        ziweiData?: any
        provenance?: any
      }
      setSnapshot({
        version: 'v3',
        snapshotHash: result.snapshotHash,
        bazi: result.baziData ?? snapshotObj,
        ziwei: result.ziweiData ?? null,
        provenance: result.provenance ?? null,
      })
      return true
    } catch (e: any) {
      const message = e?.message ?? 'Failed to prepare your Zi Wei snapshot. Please try again.'
      setSubmitError(typeof message === 'string' ? message : 'Failed to prepare your Zi Wei snapshot. Please try again.')
      return false
    } finally {
      setIsSubmitting(false)
    }
  }

  useEffect(() => {
    if (noAuth) return
    if (!hasSnapshot) return
    const href = '/forecast'
    const succeeded = replacePath(href, { state: {} })
    if (!succeeded) window.location.href = href
  }, [hasSnapshot, noAuth])

  if (hasSnapshot && !noAuth) {
    return (
      <div className="max-w-2xl mx-auto w-full">
        <Card>
          <Card.Body>
            <div className="help-sage">Loading your forecast…</div>
          </Card.Body>
        </Card>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto w-full">
      <Card>
        <Card.Body>
          <ProgressSteps
            steps={[
              { id: 'names', label: 'Names' },
              { id: 'birth', label: 'Birth Details' },
              { id: 'preview', label: 'Snapshot Preview' },
            ]}
            activeIndex={activeIndex}
            completedCount={completedCount}
          />
          <div className="mb-4">
            <Explainer storageKey="explainer:onboarding:v1" title="Sage’s Words" revisitLabel="Sage’s Words">
              To read the patterns of your destiny, I will need your name, your birth day, and, if you know it, the hour of your arrival. These are but keys to the chart of life. Rest easy — your secrets remain safe, for wisdom has no need to keep what is private.
            </Explainer>
          </div>
          <div className="grid grid-cols-1 gap-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                label="Chinese Surname"
                helpText="1–2 Chinese characters."
                input={
                  <Input
                    name="cnSurname"
                    placeholder="如：王 / 欧阳"
                    value={surname}
                    onChange={(e) => setSurname(e.target.value)}
                    pattern="[\u4e00-\u9fff]{1,2}"
                    maxLength={2}
                    required
                  />
                }
              />
              <FormField
                label="Chinese Given Name"
                helpText="Chinese characters only."
                input={
                  <Input
                    name="cnGiven"
                    placeholder="如：安"
                    value={givenName}
                    onChange={(e) => setGivenName(e.target.value)}
                    pattern="[\u4e00-\u9fff]+"
                    required
                  />
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField
                label="Birth Date"
                input={<InputDate name="birthDate" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required />}
              />
              <FormField
                label="Birth Time (optional)"
                helpText="Hour pillar uses UTC hour currently"
                input={<InputTime name="birthTime" value={birthTime} onChange={(e) => setBirthTime(e.target.value)} />}
              />
            </div>
            {/* Timezone input removed; engine uses UTC consistently */}
            {accuracyLabel ? (
              <span className="badge-sage badge-sage-hollow px-2 py-1 w-fit">Accuracy: {accuracyLabel}</span>
            ) : null}
            {error ? (
              <div role="alert" className="text-sm text-sage-error">{error}</div>
            ) : null}
            {/* Snapshot preview hidden per UX request */}
            <div className="flex gap-3 items-center">
              <GoForecastButton
                enabled={!!accuracyLabel}
                loading={isSubmitting}
                onProceed={handleProceed}
              />
            </div>
            {submitError ? (
              <div role="alert" className="text-sm text-sage-error">{submitError}</div>
            ) : null}
            <div className="help-sage text-sm">
              Privacy: Your name and birth details never leave this device. Only the derived snapshot may be saved later.
            </div>
          </div>
        </Card.Body>
      </Card>
    </div>
  )
}

function GoForecastButton({ enabled, loading, onProceed }: { enabled: boolean; loading: boolean; onProceed: () => Promise<boolean> | boolean }) {
  const noAuth = useNoAuth()
  const href = noAuth ? '/forecast?noauth=1' : '/forecast'
  const navigate = async (e: React.MouseEvent) => {
    e.preventDefault()
    if (!enabled || loading) return
    let shouldNavigate = true
    try {
      const result = await onProceed()
      if (result === false) shouldNavigate = false
    } catch {
      shouldNavigate = false
    }
    if (!shouldNavigate) return
    const succeeded = pushPath(href, { state: {} })
    if (!succeeded) window.location.href = href
  }
  return (
    <Button onClick={navigate} disabled={!enabled || loading} aria-label="Continue to Forecast">
      {loading ? 'Preparing…' : 'Continue to Forecast'}
    </Button>
  )
}
