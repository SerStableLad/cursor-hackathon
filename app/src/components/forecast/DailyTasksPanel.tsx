import { useState } from 'react'
import { useFloating, offset, flip, shift, useHover, useFocus, useDismiss, useRole, useInteractions } from '@floating-ui/react'
import Button from '@/components/ui/button'
import Checkbox from '@/components/ui/checkbox'

export type DailyTaskRecord = {
  _id: string
  taskText: string
  done: boolean
  provenance: {
    bazi: string[]
    ziwei: string[]
  }
}

type DailyTasksPanelProps = {
  taskDate: string | null
  tasks: DailyTaskRecord[] | undefined
  loading?: boolean
  generating?: boolean
  onGenerate?: (options?: { force?: boolean }) => Promise<void> | void
  onToggleTask?: (taskId: string) => Promise<void> | void
}

export default function DailyTasksPanel({
  taskDate,
  tasks,
  loading = false,
  generating = false,
  onGenerate,
  onToggleTask,
}: DailyTasksPanelProps) {
  const hasTasks = (tasks?.length ?? 0) > 0

  return (
    <section className="flex flex-col gap-4" aria-label="Daily tasks" data-testid="daily-tasks-panel">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">Daily Tasks</h3>
          <p className="text-sm text-muted-foreground">
            Seeded from your weekly forecast with BaZi provenance.
          </p>
        </div>
        {onGenerate ? (
          <Button
            size="sm"
            variant="outline"
            data-testid="generate-daily-tasks"
            onClick={() => onGenerate()}
            disabled={generating || !taskDate}
          >
            {generating ? 'Generating…' : hasTasks ? 'Regenerate tasks' : 'Generate tasks'}
          </Button>
        ) : null}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading tasks…</p>
      ) : hasTasks ? (
        <ul className="flex flex-col gap-3">
          {tasks?.map((task) => (
            <li key={task._id} className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface p-3">
              <div className="flex items-start gap-3">
                {onToggleTask ? (
                  <Checkbox
                    checked={task.done}
                    onCheckedChange={() => onToggleTask(task._id)}
                    aria-label={`Mark ${task.taskText} as done`}
                  />
                ) : null}
                <div>
                  <p className="text-sm font-medium leading-snug">{task.taskText}</p>
                  <ProvenanceBadge taskId={task._id} provenance={task.provenance} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-lg border border-dashed border-border p-6 text-center">
          <p className="text-sm text-muted-foreground">
            {taskDate
              ? 'Generate tasks to anchor this week’s flow. Sage will link actions back to your forecast and BaZi balance.'
              : 'Select a week to view and seed daily tasks.'}
          </p>
        </div>
      )}
    </section>
  )
}

type ProvenanceBadgeProps = {
  taskId: string
  provenance: {
    bazi: string[]
    ziwei: string[]
  }
}

function ProvenanceBadge({ taskId, provenance }: ProvenanceBadgeProps) {
  const [open, setOpen] = useState(false)
  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: 'top',
    middleware: [offset(8), flip(), shift()],
  })
  const hover = useHover(context, { move: false })
  const focus = useFocus(context)
  const dismiss = useDismiss(context)
  const role = useRole(context, { role: 'tooltip' })
  const { getReferenceProps, getFloatingProps } = useInteractions([hover, focus, dismiss, role])

  const showTooltip = provenance.bazi.length > 0 || provenance.ziwei.length > 0
  if (!showTooltip) return null

  return (
    <div className="mt-2">
      <button
        type="button"
        ref={refs.setReference}
        {...getReferenceProps({
          className: 'text-xs font-medium text-primary underline',
          'data-testid': `provenance-trigger-${taskId}`,
        })}
      >
        Why this task?
      </button>
      {open ? (
        <div
          ref={refs.setFloating}
          style={floatingStyles}
          {...getFloatingProps({
            className: 'w-64 rounded-md border border-border bg-surface p-3 text-left shadow-lg',
            'data-testid': `provenance-tooltip-${taskId}`,
          })}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Zi Wei Focus</p>
          <ul className="mt-1 space-y-1 text-xs text-foreground">
            {provenance.ziwei.map((entry, index) => (
              <li key={`ziwei-${index}`}>{entry}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">BaZi Support</p>
          <ul className="mt-1 space-y-1 text-xs text-foreground">
            {provenance.bazi.map((entry, index) => (
              <li key={`bazi-${index}`}>{entry}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
