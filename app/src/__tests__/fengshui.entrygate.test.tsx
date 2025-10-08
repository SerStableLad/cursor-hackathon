import { describe, beforeEach, afterEach, it, expect, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FengShuiPage from '../pages/FengShui'
import { DerivedSnapshotProvider } from '../contexts/DerivedSnapshotContext'

let latestMock: any = []
let existenceMock: { hasAny: boolean } | undefined

vi.mock('convex/react', () => ({
  useAction: () => vi.fn(),
  useMutation: () => vi.fn(),
  useQuery: (_query: unknown, args: unknown) => {
    if (args === 'skip') return undefined
    if (args && typeof args === 'object' && 'limit' in (args as Record<string, unknown>)) {
      return latestMock
    }
    return existenceMock
  },
}))

describe('FengShui entry gate', () => {
  beforeEach(() => {
    localStorage.clear()
    latestMock = []
    existenceMock = undefined
  })

  afterEach(() => {
    cleanup()
  })

  function renderPage() {
    return render(
      <DerivedSnapshotProvider>
        <FengShuiPage />
      </DerivedSnapshotProvider>,
    )
  }

  it('forces the onboarding modal when the user has no recommendations', async () => {
    existenceMock = { hasAny: false }

    renderPage()

    const modal = await screen.findByRole('dialog', { name: /feng shui onboarding/i })
    expect(modal).toBeInTheDocument()
  })

  it('skips the forced onboarding when recommendations already exist', async () => {
    existenceMock = { hasAny: true }
    latestMock = []

    renderPage()

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /feng shui onboarding/i })).not.toBeInTheDocument()
    })
  })

  it('reopens the onboarding modal after Skip while no recommendations exist', async () => {
    existenceMock = { hasAny: false }
    latestMock = []

    const utils = renderPage()

    const skip = await screen.findByRole('button', { name: /skip/i })
    await userEvent.click(skip)

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /feng shui onboarding/i })).toBeInTheDocument()
    })

    utils.unmount()

    renderPage()

    const modalAgain = await screen.findByRole('dialog', { name: /feng shui onboarding/i })
    expect(modalAgain).toBeInTheDocument()
  })
})
