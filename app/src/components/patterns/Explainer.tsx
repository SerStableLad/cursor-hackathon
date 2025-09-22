import { useEffect, useState } from 'react'
import Button from '../ui/button'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'

export type ExplainerProps = {
  storageKey: string
  title?: string
  children: React.ReactNode
  revisitLabel?: string
}

export default function Explainer({ storageKey, title = "Sage’s Words", children, revisitLabel = "Sage’s Words" }: ExplainerProps) {
  const [open, setOpen] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const noAuth = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('noauth') === '1'
  const prefs = useQuery(api.user.getPreferences, noAuth ? 'skip' : {}) as { explainersDismissed: Record<string, boolean> } | undefined
  const setDismissedRemote = useMutation(api.user.setExplainerDismissed)

  useEffect(() => {
    if (!noAuth && prefs) {
      const isDismissed = !!prefs.explainersDismissed?.[storageKey]
      setDismissed(isDismissed)
      setOpen(!isDismissed)
      return
    }
    try {
      const v = localStorage.getItem(storageKey)
      const isDismissed = v === '1'
      setDismissed(isDismissed)
      setOpen(!isDismissed)
    } catch {
      setOpen(true)
    }
  }, [noAuth, prefs, storageKey])

  const dismiss = () => {
    if (!noAuth) {
      try { void setDismissedRemote({ key: storageKey }) } catch {}
    } else {
      try { localStorage.setItem(storageKey, '1') } catch {}
    }
    setDismissed(true)
    setOpen(false)
  }

  if (open) {
    return (
      <div className="panel-sage" role="note" aria-live="polite">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg mb-2">{title}</h3>
            <div className="help-sage" style={{ lineHeight: 1.5 }}>{children}</div>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={dismiss}>Got it</Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-end">
      {!dismissed && (
        <Button variant="ghost" onClick={() => setOpen(true)} aria-label={revisitLabel}>
          {revisitLabel}
        </Button>
      )}
      {dismissed && (
        <Button variant="ghost" onClick={() => setOpen(true)} aria-label={revisitLabel}>
          {revisitLabel}
        </Button>
      )}
    </div>
  )
}
