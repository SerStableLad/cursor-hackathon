import { describe, beforeEach, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FengShuiPage from '../pages/FengShui'
import { DerivedSnapshotProvider } from '../contexts/DerivedSnapshotContext'

const actionSpies: Array<ReturnType<typeof vi.fn>> = []
let latestMock: any = []
let existenceMock: { hasAny: boolean } | undefined

vi.mock('convex/react', () => ({
  useAction: () => {
    const fn = vi.fn(async () => undefined)
    actionSpies.push(fn)
    return fn
  },
  useQuery: (_query: unknown, args: unknown) => {
    if (args === 'skip') return undefined
    if (args && typeof args === 'object' && 'limit' in (args as Record<string, unknown>)) {
      return latestMock
    }
    return existenceMock
  },
  useMutation: () => vi.fn(),
}))

describe('FengShui onboarding v2 — living situation', () => {
  beforeEach(() => {
    localStorage.clear()
    actionSpies.length = 0
    latestMock = []
    existenceMock = { hasAny: false }
  })

  function renderPage() {
    return render(
      <DerivedSnapshotProvider>
        <FengShuiPage />
      </DerivedSnapshotProvider>,
    )
  }

  it('defaults radiogroup to living solo and shows partner help copy only when selected', async () => {
    const user = userEvent.setup()
    renderPage()

    const modal = await screen.findByRole('dialog', { name: /feng shui onboarding/i })
    const soloOption = within(modal).getByRole('radio', { name: /living solo/i })
    const partnerOption = within(modal).getByRole('radio', { name: /with a partner/i })

    expect(soloOption).toBeChecked()
    expect(partnerOption).not.toBeChecked()
    expect(screen.queryByTestId('fengshui-partner-help')).toBeNull()

    await user.click(partnerOption)

    expect(partnerOption).toBeChecked()
    expect(await screen.findByTestId('fengshui-partner-help')).toBeInTheDocument()

    await user.click(soloOption)

    expect(soloOption).toBeChecked()
    expect(screen.queryByTestId('fengshui-partner-help')).toBeNull()
  })

  it('persists living situation selection to the v2 onboarding storage key', async () => {
    const user = userEvent.setup()
    renderPage()

    const modal = await screen.findByRole('dialog', { name: /feng shui onboarding/i })
    const partnerOption = within(modal).getByRole('radio', { name: /with a partner/i })

    await user.click(partnerOption)

    const stored = localStorage.getItem('fengshui:onboarding:v2:state')
    expect(stored).toBeTruthy()
    expect(stored).toContain('"livingSituation":"partner"')
    expect(localStorage.getItem('fengshui:onboarding:v1:state')).toBeNull()

    await user.click(within(modal).getByRole('radio', { name: /living solo/i }))

    const updated = localStorage.getItem('fengshui:onboarding:v2:state')
    expect(updated).toContain('"livingSituation":"solo"')
  })
})
