import Button from '@/components/ui/button'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { useNoAuth } from '@/lib/noauth'
import { useDismissibleExplainer } from '@/hooks/useDismissibleExplainer'

export type ExplainerProps = {
  storageKey: string
  title?: string
  children: React.ReactNode
  revisitLabel?: string
}

export default function Explainer({ storageKey, title = "Sage’s Words", children, revisitLabel = "Sage’s Words" }: ExplainerProps) {
  const noAuth = useNoAuth()
  const prefs = useQuery(api.user.getPreferences, noAuth ? 'skip' : {}) as { explainersDismissed: Record<string, boolean> } | undefined
  const setDismissedRemote = useMutation(api.user.setExplainerDismissed)

  const remoteDismissed = prefs?.explainersDismissed?.[storageKey]
  const { ready, isOpen, dismissed, dismiss, open } = useDismissibleExplainer({
    storageKey,
    noAuth,
    remoteDismissed,
    onRemoteDismiss: noAuth ? undefined : () => setDismissedRemote({ key: storageKey }),
  })

  if (!ready) {
    return null
  }

  if (isOpen) {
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

  if (!dismissed) return null

  return (
    <div className="flex justify-end">
      <Button variant="ghost" onClick={open} aria-label={revisitLabel}>
        {revisitLabel}
      </Button>
    </div>
  )
}
