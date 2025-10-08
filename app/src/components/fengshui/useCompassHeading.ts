import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { extractCompassHeading } from '../../lib/fengshui/compass'

type PermissionResult = 'granted' | 'denied'

type CompassStatus = 'idle' | 'requesting' | 'listening' | 'denied' | 'unsupported'
type CompassPermission = 'prompt' | PermissionResult | 'unsupported'

export type UseCompassHeadingOptions = {
  debounceMs?: number
}

export function useCompassHeading(options: UseCompassHeadingOptions = {}) {
  const { debounceMs = 120 } = options
  const isBrowser = typeof window !== 'undefined'
  const supportsOrientation = isBrowser && typeof window.DeviceOrientationEvent !== 'undefined'

  const [heading, setHeading] = useState<number | null>(null)
  const [status, setStatus] = useState<CompassStatus>(() => (supportsOrientation ? 'idle' : 'unsupported'))
  const [permission, setPermission] = useState<CompassPermission>(() => (supportsOrientation ? 'prompt' : 'unsupported'))

  const listenerRef = useRef<(event: DeviceOrientationEvent) => void>()
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingHeadingRef = useRef<number | null>(null)
  const listeningRef = useRef(false)

  const clearTimer = useCallback(() => {
    if (timerRef.current != null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const stopListening = useCallback(() => {
    if (!isBrowser) return
    if (listenerRef.current && listeningRef.current) {
      window.removeEventListener('deviceorientation', listenerRef.current)
      listeningRef.current = false
    }
    clearTimer()
  }, [clearTimer, isBrowser])

  const debouncedUpdate = useCallback(() => {
    if (pendingHeadingRef.current == null) return
    setHeading(pendingHeadingRef.current)
    pendingHeadingRef.current = null
    timerRef.current = null
  }, [])

  const startListening = useCallback(() => {
    if (!supportsOrientation || !isBrowser || listeningRef.current) return

    const handler = (event: DeviceOrientationEvent) => {
      const nextHeading = extractCompassHeading(event)
      if (nextHeading == null) return
      pendingHeadingRef.current = nextHeading
      clearTimer()
      timerRef.current = window.setTimeout(debouncedUpdate, debounceMs)
    }

    listenerRef.current = handler
    window.addEventListener('deviceorientation', handler)
    listeningRef.current = true
  }, [clearTimer, debounceMs, debouncedUpdate, isBrowser, supportsOrientation])

  useEffect(() => {
    return () => {
      stopListening()
    }
  }, [stopListening])

  const requestPermission = useCallback(async (): Promise<'granted' | 'denied' | 'unsupported'> => {
    if (!supportsOrientation || !isBrowser) {
      setStatus('unsupported')
      setPermission('unsupported')
      return 'unsupported'
    }

    setStatus('requesting')
    let result: PermissionResult
    const requestPermissionFn = (window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<PermissionResult>
    })?.requestPermission

    try {
      if (typeof requestPermissionFn === 'function') {
        result = await requestPermissionFn()
      } else {
        result = 'granted'
      }
    } catch {
      result = 'denied'
    }

    if (result === 'granted') {
      setPermission('granted')
      setStatus('listening')
      startListening()
    } else {
      setPermission('denied')
      setStatus('denied')
      stopListening()
    }

    return result
  }, [isBrowser, startListening, stopListening, supportsOrientation])

  useEffect(() => {
    if (status === 'listening') startListening()
  }, [startListening, status])

  const api = useMemo(
    () => ({
      heading,
      status,
      permission,
      isSupported: supportsOrientation,
      requestPermission,
    }),
    [heading, permission, requestPermission, status, supportsOrientation],
  )

  return api
}

export type UseCompassHeadingReturn = ReturnType<typeof useCompassHeading>
