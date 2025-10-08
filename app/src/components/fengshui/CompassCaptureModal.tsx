import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'

import { COMPASS_DIRECTION_LABELS, directionToHeading, headingToDirection, normalizeCompassHeading } from '../../lib/fengshui/compass'
import type { CompassDirection } from '../../lib/fengshui/constants'
import { useCompassHeading } from './useCompassHeading'
import Button from '../ui/button'

export type CompassCaptureModalProps = {
  isOpen: boolean
  onClose: () => void
  onLock: (result: { heading: number; direction: CompassDirection }) => void
}

const FOCUSABLE_SELECTOR = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
const MANUAL_DIRECTIONS: CompassDirection[] = [
  'north',
  'northEast',
  'east',
  'southEast',
  'south',
  'southWest',
  'west',
  'northWest',
]

function formatHeading(value: number | null): string {
  if (typeof value !== 'number') return '—°'
  return `${value}\u00B0`
}

export default function CompassCaptureModal({ isOpen, onClose, onLock }: CompassCaptureModalProps) {
  const { heading, requestPermission } = useCompassHeading()
  const [manualDirection, setManualDirection] = useState<CompassDirection | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) return
    requestPermission().catch(() => {
      // Swallow permission errors; users can still choose a direction manually.
    })
  }, [isOpen, requestPermission])

  useEffect(() => {
    if (!isOpen) setManualDirection(null)
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const closeButton = closeButtonRef.current
    if (closeButton) {
      closeButton.focus()
      return
    }
    const dialog = dialogRef.current
    if (!dialog) return
    const first = dialog.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
    first?.focus()
  }, [isOpen])

  const liveDirection = useMemo(() => (heading != null ? headingToDirection(heading) : null), [heading])
  const resolvedDirection = manualDirection ?? liveDirection
  const resolvedHeading = useMemo(() => {
    if (manualDirection) return normalizeCompassHeading(directionToHeading(manualDirection))
    if (typeof heading === 'number') return heading
    return null
  }, [heading, manualDirection])

  const lockDisabled = resolvedDirection == null

  function handleLock() {
    if (lockDisabled || resolvedDirection == null) return
    const headingValue = resolvedHeading ?? directionToHeading(resolvedDirection)
    onLock({ heading: headingValue, direction: resolvedDirection })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (event.key !== 'Tab') return

    const dialog = dialogRef.current
    if (!dialog) return
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
      (element) => !element.hasAttribute('disabled') && element.getAttribute('aria-hidden') !== 'true',
    )
    if (focusable.length === 0) return

    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    const active = document.activeElement as HTMLElement | null

    if (!active || !dialog.contains(active)) {
      event.preventDefault()
      first.focus()
      return
    }

    if (event.shiftKey) {
      if (active === first) {
        event.preventDefault()
        last.focus()
      }
    } else if (active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-8">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="compass-capture-title"
        className="card-sage w-full max-w-md rounded-3xl p-6 shadow-lg"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="compass-capture-title" className="text-xl font-semibold">
              Capture Your Compass Heading
            </h2>
            <p className="help-sage mt-2 text-sm">
              Allow Sage to read a live compass heading or choose one of the eight Feng Shui directions.
            </p>
          </div>
          <Button
            ref={closeButtonRef}
            type="button"
            variant="ghost"
            onClick={onClose}
            aria-label="Close compass capture"
          >
            Close
          </Button>
        </div>

        <div className="mt-6 flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-6">
          <div>
            <p className="text-sm text-slate-600">Live heading</p>
            <p className="text-3xl font-semibold" data-testid="compass-live-heading">
              {formatHeading(heading)}
            </p>
            <p className="text-sm text-slate-600" data-testid="compass-live-direction">
              {resolvedDirection ? COMPASS_DIRECTION_LABELS[resolvedDirection] : 'Direction pending'}
            </p>
          </div>
          <div className="text-right text-xs text-slate-500">
            Updates after your device stabilises.
          </div>
        </div>

        <form
          className="mt-6 flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            handleLock()
          }}
        >
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-slate-700">Manual direction</legend>
            <div role="radiogroup" aria-label="Manual direction" className="grid grid-cols-2 gap-2">
              {MANUAL_DIRECTIONS.map((direction) => {
                const checked = manualDirection === direction
                return (
                  <label
                    key={direction}
                    className={`flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm ${
                      checked ? 'border-slate-800 bg-slate-50' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="manual-direction"
                      value={direction}
                      checked={checked}
                      onChange={() => setManualDirection(direction)}
                    />
                    <span>{COMPASS_DIRECTION_LABELS[direction]}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" onClick={handleLock} disabled={lockDisabled}>
              Lock Direction
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
