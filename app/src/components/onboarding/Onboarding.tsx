import { useEffect, useState } from 'react'
import Card from '../ui/card'
import Button from '../ui/button'
import Input, { FormField, InputDate, InputTime } from '../ui/input'
import { computeDerivedSnapshot } from '../../lib/bazi-engine/snapshot'
import Explainer from '../patterns/Explainer'
import { useDerivedSnapshot } from '../../contexts/DerivedSnapshotContext'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'

export default function Onboarding() {
  const { setSnapshot } = useDerivedSnapshot()
  const noAuth = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('noauth') === '1'
  const [surname, setSurname] = useState('')
  const [givenName, setGivenName] = useState('')
  const [birthDate, setBirthDate] = useState('') // YYYY-MM-DD
  const [birthTime, setBirthTime] = useState('') // HH:mm
  const [error, setError] = useState<string | null>(null)
  const [snapshotJSON, setSnapshotJSON] = useState<string>('')
  const [accuracy, setAccuracy] = useState<'full' | 'partial' | null>(null)
  const [snapshotObj, setSnapshotObj] = useState<any>(null)
  const saveDerived = useMutation(api.bazi.saveDerived)
  const hasSnapshot = useQuery(api.bazi.hasSnapshot, noAuth ? 'skip' : {}) as boolean | undefined

  const canCompute = surname && givenName && /^\d{4}-\d{2}-\d{2}$/.test(birthDate)

  const handleCompute = () => {
    setError(null)
    try {
      const fullName = `${surname}${givenName}`
      const snap = computeDerivedSnapshot({
        name: fullName,
        birthISODate: birthDate,
        birthISOTime: birthTime ? `${birthTime}:00Z` : undefined,
        timezone: 'UTC',
        options: { surnameLength: (surname.length === 2 ? 2 : 1) },
      })
      setSnapshot(snap as any)
      setSnapshotObj(snap as any)
      setSnapshotJSON(JSON.stringify(
        {
          accuracy: snap.accuracy,
          dayMaster: snap.dayMaster,
          pillars: {
            year: `${snap.pillars.year.stem}-${snap.pillars.year.branch}`,
            month: `${snap.pillars.month.stem}-${snap.pillars.month.branch}`,
            day: `${snap.pillars.day.stem}-${snap.pillars.day.branch}`,
            hour: snap.pillars.hour ? `${snap.pillars.hour.stem}-${snap.pillars.hour.branch}` : undefined,
          },
          elementScores: snap.elementScores,
        },
        null,
        2,
      ))
      setAccuracy(snap.accuracy)
    } catch (e: any) {
      setError(e?.message || 'Failed to compute snapshot')
      setSnapshotJSON('')
      setAccuracy(null)
      setSnapshot(null)
      setSnapshotObj(null)
    }
  }

  useEffect(() => {
    // Auto-compute when fields are valid
    if (canCompute) handleCompute()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surname, givenName, birthDate, birthTime])

  useEffect(() => {
    if (noAuth) return
    if (!hasSnapshot) return
    const href = '/forecast'
    try {
      window.history.replaceState({}, '', href)
      window.dispatchEvent(new PopStateEvent('popstate'))
    } catch {
      window.location.href = href
    }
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
            <div className="flex gap-3 items-center">
              <Button onClick={handleCompute} disabled={!canCompute}>Preview Snapshot</Button>
              {accuracy && (
                <span className="badge-sage badge-sage-hollow px-2 py-1">Accuracy: {accuracy}</span>
              )}
            </div>
            {error ? (
              <div role="alert" className="text-sm" style={{ color: 'var(--color-sage-red)' }}>{error}</div>
            ) : null}
            <div>
              <label className="label-sage">Snapshot Preview</label>
              <pre className="input-sage mt-2" style={{ whiteSpace: 'pre-wrap' }}>{snapshotJSON || 'Fill fields to preview derived snapshot...'}</pre>
            </div>
            <div className="flex gap-3 items-center">
              <GoForecastButton
                enabled={!!accuracy}
                onProceed={async () => {
                  const noAuth = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('noauth') === '1'
                  if (noAuth) return
                  if (snapshotObj) {
                    try { await saveDerived({ snapshot: snapshotObj } as any) } catch (e) { console.warn('saveDerived failed', e) }
                  }
                }}
              />
            </div>
            <div className="help-sage text-sm">
              Privacy: Your name and birth details never leave this device. Only the derived snapshot may be saved later.
            </div>
          </div>
        </Card.Body>
      </Card>
    </div>
  )
}

function GoForecastButton({ enabled, onProceed }: { enabled: boolean; onProceed?: () => Promise<void> | void }) {
  const noAuth = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('noauth') === '1'
  const href = noAuth ? '/forecast?noauth=1' : '/forecast'
  const navigate = async (e: React.MouseEvent) => {
    e.preventDefault()
    try { if (onProceed) await onProceed() } catch {}
    try {
      window.history.pushState({}, '', href)
      window.dispatchEvent(new PopStateEvent('popstate'))
    } catch {
      window.location.href = href
    }
  }
  return (
    <Button onClick={navigate} disabled={!enabled} aria-label="Continue to Forecast">
      Continue to Forecast
    </Button>
  )
}
