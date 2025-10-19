import { useCallback, useEffect, useState } from 'react'
import { readString, remove, writeString } from '@/lib/storage/safeStorage'

export interface UseDismissibleExplainerOptions {
  storageKey: string
  noAuth: boolean
  remoteDismissed?: boolean
  onRemoteDismiss?: () => Promise<void> | void
}

export interface UseDismissibleExplainerResult {
  ready: boolean
  isOpen: boolean
  dismissed: boolean
  open: () => void
  dismiss: () => void
}

export function useDismissibleExplainer({
  storageKey,
  noAuth,
  remoteDismissed,
  onRemoteDismiss,
}: UseDismissibleExplainerOptions): UseDismissibleExplainerResult {
  const [ready, setReady] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    if (noAuth) {
      const stored = readString(storageKey)
      const isDismissed = stored === '1'
      setDismissed(isDismissed)
      setIsOpen(!isDismissed)
      setReady(true)
      return
    }

    if (typeof remoteDismissed === 'boolean') {
      if (remoteDismissed) writeString(storageKey, '1')
      else remove(storageKey)
      setDismissed(remoteDismissed)
      setIsOpen(!remoteDismissed)
      setReady(true)
      return
    }

    const stored = readString(storageKey)
    const isDismissed = stored === '1'
    setDismissed(isDismissed)
    setIsOpen(!isDismissed)
    setReady(true)
  }, [noAuth, remoteDismissed, storageKey])

  const dismiss = useCallback(() => {
    if (!ready) return

    writeString(storageKey, '1')

    if (!noAuth && onRemoteDismiss) {
      Promise.resolve(onRemoteDismiss()).catch(() => {
        writeString(storageKey, '1')
      })
    }

    setDismissed(true)
    setIsOpen(false)
  }, [noAuth, onRemoteDismiss, ready, storageKey])

  const open = useCallback(() => {
    setIsOpen(true)
  }, [])

  return {
    ready,
    isOpen,
    dismissed,
    open,
    dismiss,
  }
}
