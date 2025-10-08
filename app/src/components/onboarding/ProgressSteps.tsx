import { useEffect, useMemo, useState } from 'react'

type Step = {
  id: string
  label: string
}

export interface ProgressStepsProps {
  steps: Step[]
  activeIndex: number
  completedCount: number
}

export default function ProgressSteps({ steps, activeIndex, completedCount }: ProgressStepsProps) {
  const totalSteps = steps.length
  const clampedActive = Math.min(Math.max(activeIndex, 0), Math.max(totalSteps - 1, 0))
  const computedPercent = totalSteps === 0 ? 0 : Math.round((completedCount / totalSteps) * 100)
  const [statusMessage, setStatusMessage] = useState('')

  useEffect(() => {
    if (!totalSteps) {
      setStatusMessage('')
      return
    }
    const step = steps[clampedActive]
    setStatusMessage(`Step ${clampedActive + 1} of ${totalSteps}: ${step.label}. ${computedPercent}% complete.`)
  }, [clampedActive, computedPercent, steps, totalSteps])

  const items = useMemo(
    () =>
      steps.map((step, index) => {
        const isCurrent = index === clampedActive
        const isComplete = index < completedCount
        const isUpcoming = !isCurrent && !isComplete
        return {
          step,
          index,
          isCurrent,
          isComplete,
          isUpcoming,
        }
      }),
    [clampedActive, completedCount, steps]
  )

  return (
    <div className="mb-6" aria-labelledby="onboarding-progress-heading" role="group">
      <div className="sr-only" role="status" aria-live="polite">
        {statusMessage}
      </div>
      <div id="onboarding-progress-heading" className="label-sage font-medium">
        Progress
      </div>
      <div className="mt-2" aria-hidden="true">
        <div
          style={{
            backgroundColor: 'var(--color-sage-gray-200, #e5e7eb)',
            height: '0.5rem',
            borderRadius: '9999px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${Math.min(Math.max(computedPercent, 0), 100)}%`,
              backgroundColor: 'var(--color-sage-green-500, #0f766e)',
              height: '100%',
            }}
          />
        </div>
      </div>
      <ol className="mt-3 grid grid-cols-3 gap-2 text-sm" aria-label="Onboarding steps">
        {items.map(({ step, index, isCurrent, isComplete, isUpcoming }) => (
          <li
            key={step.id}
            className="rounded px-2 py-1"
            style={{
              border: `1px solid ${
                isCurrent ? 'var(--color-sage-green-500, #0f766e)' : 'transparent'
              }`,
              backgroundColor: isCurrent
                ? 'var(--color-sage-green-50, #ecfdf5)'
                : isComplete
                ? 'var(--color-sage-green-25, #f0fdf4)'
                : 'var(--color-sage-gray-100, #f3f4f6)',
              color: isCurrent || isComplete
                ? 'var(--color-sage-green-700, #0e4f46)'
                : 'var(--color-sage-gray-600, #4b5563)',
            }}
            aria-current={isCurrent ? 'step' : undefined}
          >
            <div className="flex items-center gap-2">
              <span className="font-medium" aria-hidden="true">
                {index + 1}
              </span>
              <span>{step.label}</span>
              {isComplete && !isCurrent ? (
                <span aria-hidden="true">✓</span>
              ) : null}
            </div>
            <span className="sr-only">
              {isCurrent ? 'Current step' : isComplete ? 'Completed step' : isUpcoming ? 'Upcoming step' : ''}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
