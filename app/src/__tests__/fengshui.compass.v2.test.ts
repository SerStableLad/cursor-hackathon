import { describe, beforeEach, afterEach, it, expect, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useCompassHeading } from '../components/fengshui/useCompassHeading'

class MockDeviceOrientationEvent extends Event {
  static requestPermission: ReturnType<typeof vi.fn> = vi.fn()

  alpha: number | null
  webkitCompassHeading: number | null

  constructor(type: string, init: { alpha?: number | null; webkitCompassHeading?: number | null } = {}) {
    super(type)
    this.alpha = init.alpha ?? null
    this.webkitCompassHeading = init.webkitCompassHeading ?? null
  }
}

const originalDeviceOrientationEvent = globalThis.DeviceOrientationEvent

function installMockOrientationEvent(permission: 'granted' | 'denied' = 'granted') {
  MockDeviceOrientationEvent.requestPermission = vi.fn(async () => permission)
  Object.defineProperty(globalThis, 'DeviceOrientationEvent', {
    configurable: true,
    writable: true,
    value: MockDeviceOrientationEvent,
  })
}

function restoreOrientationEvent() {
  if (originalDeviceOrientationEvent) {
    Object.defineProperty(globalThis, 'DeviceOrientationEvent', {
      configurable: true,
      writable: true,
      value: originalDeviceOrientationEvent,
    })
  } else {
    delete (globalThis as any).DeviceOrientationEvent
  }
}

describe('useCompassHeading — v2 behaviour', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    restoreOrientationEvent()
  })

  it('requests permission and debounces updates', async () => {
    installMockOrientationEvent('granted')
    const { result } = renderHook(() => useCompassHeading({ debounceMs: 100 }))

    expect(result.current.status).toBe('idle')

    await act(async () => {
      await result.current.requestPermission()
    })

    expect(result.current.status).toBe('listening')
    expect(result.current.permission).toBe('granted')

    act(() => {
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { webkitCompassHeading: 90 }) as Event)
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { webkitCompassHeading: 180 }) as Event)
    })

    expect(result.current.heading).toBeNull()

    await act(async () => {
      vi.advanceTimersByTime(100)
    })

    expect(result.current.heading).toBe(180)
  })

  it('marks denied or unsupported scenarios correctly', async () => {
    installMockOrientationEvent('denied')
    const denied = renderHook(() => useCompassHeading())

    await act(async () => {
      await denied.result.current.requestPermission()
    })

    expect(denied.result.current.status).toBe('denied')
    expect(denied.result.current.permission).toBe('denied')

    delete (globalThis as any).DeviceOrientationEvent
    const unsupported = renderHook(() => useCompassHeading())
    expect(unsupported.result.current.status).toBe('unsupported')
    expect(unsupported.result.current.isSupported).toBe(false)
  })

  it('clamps noisy readings to the 0–360 range inclusive', async () => {
    installMockOrientationEvent('granted')
    const { result } = renderHook(() => useCompassHeading({ debounceMs: 50 }))

    await act(async () => {
      await result.current.requestPermission()
    })

    act(() => {
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { webkitCompassHeading: 725 }) as Event)
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: -42 }) as Event)
    })

    await act(async () => {
      vi.advanceTimersByTime(50)
    })

    expect(result.current.heading).toBe(0)

    act(() => {
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { webkitCompassHeading: 361 }) as Event)
    })

    await act(async () => {
      vi.advanceTimersByTime(50)
    })

    expect(result.current.heading).toBe(360)
  })
})
