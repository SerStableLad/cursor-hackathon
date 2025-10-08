import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import CompassCaptureModal from '../components/fengshui/CompassCaptureModal'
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
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
    delete (globalThis as any).DeviceOrientationEvent
  }
}

afterEach(() => {
  cleanup()
})

describe('useCompassHeading', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    restoreOrientationEvent()
  })

  test('requests permission and resolves heading when granted', async () => {
    installMockOrientationEvent('granted')
    const { result } = renderHook(() => useCompassHeading({ debounceMs: 150 }))

    expect(result.current.status).toBe('idle')
    expect(result.current.permission).toBe('prompt')

    await act(async () => {
      await result.current.requestPermission()
    })

    expect(result.current.status).toBe('listening')
    expect(result.current.permission).toBe('granted')

    act(() => {
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', {
        webkitCompassHeading: 274.7,
      }) as Event)
    })

    expect(result.current.heading).toBeNull()

    await act(async () => {
      vi.advanceTimersByTime(150)
    })

    expect(result.current.heading).toBe(275)
  })

  test('marks permission denied when the browser rejects the request', async () => {
    installMockOrientationEvent('denied')
    const { result } = renderHook(() => useCompassHeading())

    await act(async () => {
      await result.current.requestPermission()
    })

    expect(result.current.status).toBe('denied')
    expect(result.current.permission).toBe('denied')
    expect(result.current.heading).toBeNull()
  })

  test('treats missing DeviceOrientationEvent API as unsupported', () => {
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
    delete (globalThis as any).DeviceOrientationEvent
    const { result } = renderHook(() => useCompassHeading())

    expect(result.current.status).toBe('unsupported')
    expect(result.current.isSupported).toBe(false)
    expect(result.current.permission).toBe('unsupported')
  })

  test('debounces multiple rapid readings and keeps the most recent value', async () => {
    installMockOrientationEvent('granted')
    const { result } = renderHook(() => useCompassHeading({ debounceMs: 100 }))

    await act(async () => {
      await result.current.requestPermission()
    })

    act(() => {
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', {
        alpha: 90,
      }) as Event)
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', {
        alpha: 180,
      }) as Event)
    })

    await act(async () => {
      vi.advanceTimersByTime(100)
    })

    expect(result.current.heading).toBe(180)
  })
})

describe('CompassCaptureModal', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    restoreOrientationEvent()
  })

  function setup(props: Partial<ComponentProps<typeof CompassCaptureModal>> = {}) {
    const onClose = vi.fn()
    const onLock = vi.fn()
    render(
      <CompassCaptureModal
        isOpen
        onClose={onClose}
        onLock={onLock}
        {...props}
      />,
    )
    return { onClose, onLock }
  }

  test('shows live heading dial and direction choices', async () => {
    installMockOrientationEvent('granted')
    setup()

    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByTestId('compass-live-heading')).toHaveTextContent('—°')
    expect(screen.getByRole('radiogroup', { name: /manual direction/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /^north$/i })).toBeInTheDocument()

    act(() => {
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', {
        webkitCompassHeading: 45,
      }) as Event)
    })

    await act(async () => {
      vi.advanceTimersByTime(120)
    })

    expect(screen.getByTestId('compass-live-heading')).toHaveTextContent('45°')
    expect(screen.getByTestId('compass-live-direction')).toHaveTextContent(/north-east/i)
  })

  test('locks direction via button using live reading fallback', async () => {
    installMockOrientationEvent('granted')
    const { onLock } = setup()

    await act(async () => {
      await Promise.resolve()
    })

    act(() => {
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', {
        webkitCompassHeading: 200,
      }) as Event)
    })

    await act(async () => {
      vi.advanceTimersByTime(120)
    })

    fireEvent.click(screen.getByRole('button', { name: /^lock direction$/i }))
    expect(onLock).toHaveBeenCalledWith({ heading: 200, direction: 'south' })
  })

  test('allows manual direction selection when sensors unavailable', async () => {
    installMockOrientationEvent('denied')
    const { onLock } = setup()

    await act(async () => {
      await Promise.resolve()
    })

    const northWest = screen.getByRole('radio', { name: /north-west/i })
    fireEvent.click(northWest)

    fireEvent.click(screen.getByRole('button', { name: /^lock direction$/i }))
    expect(onLock).toHaveBeenCalledWith({ heading: 315, direction: 'northWest' })
  })
})

describe('CompassCaptureModal accessibility', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    restoreOrientationEvent()
  })

  test('announces dialog, traps focus, and supports keyboard submission', async () => {
    installMockOrientationEvent('granted')
    const onClose = vi.fn()
    const onLock = vi.fn()
    const user = userEvent.setup()
    render(
      <CompassCaptureModal
        isOpen
        onClose={onClose}
        onLock={onLock}
      />,
    )

    await act(async () => {
      await Promise.resolve()
    })

    const dialog = screen.getByRole('dialog', { name: /capture your compass heading/i })
    expect(dialog).toHaveAttribute('aria-modal', 'true')

    const closeButton = screen.getByRole('button', { name: /close compass capture/i })
    const manualRadios = screen.getAllByRole('radio')
    const cancelButton = screen.getByRole('button', { name: /cancel/i })
    const lockButton = screen.getByRole('button', { name: /^lock direction$/i })

    fireEvent.click(manualRadios[0])

    closeButton.focus()
    await user.tab()
    expect(manualRadios[0]).toHaveFocus()

    await user.tab()
    expect(cancelButton).toHaveFocus()
    await user.tab()
    expect(lockButton).toHaveFocus()
    await user.tab()
    expect(closeButton).toHaveFocus()

    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(lockButton).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onLock).toHaveBeenCalled()

    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })
})
