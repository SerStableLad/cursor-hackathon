import { describe, beforeEach, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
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

describe('FengShui onboarding v2 — room capture', () => {
  beforeEach(() => {
    localStorage.clear()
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

  async function advanceToRoomsStep(user = userEvent.setup()) {
    renderPage()

    const modal = await screen.findByRole('dialog', { name: /feng shui onboarding/i })
    await user.click(within(modal).getByRole('button', { name: /continue/i }))

    const heading = await screen.findByRole('heading', { name: /room & compass setup/i })
    const section = heading.closest('section')
    if (!section) throw new Error('expected rooms section')
    return { user, section, withinSection: within(section) }
  }

  it('lists the required four rooms with expected labels', async () => {
    const { withinSection } = await advanceToRoomsStep()

    const list = withinSection.getByRole('list', { name: /room directions/i })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(4)

    const labels = items.map((item) => item.textContent ?? '')
    expect(labels.join(' | ')).toMatch(/Entrance/)
    expect(labels.join(' | ')).toMatch(/Master Bedroom/)
    expect(labels.join(' | ')).toMatch(/Kitchen/)
    expect(labels.join(' | ')).toMatch(/Study/)
  })

  it('captures a direction via the compass modal and updates the summary', async () => {
    const { user, withinSection } = await advanceToRoomsStep()

    const captureButtons = withinSection.getAllByRole('button', { name: /capture direction/i })
    expect(captureButtons).toHaveLength(4)

    await user.click(captureButtons[0])

    const compassDialog = await screen.findByRole('dialog', { name: /capture your compass heading/i })
    await user.click(within(compassDialog).getByRole('radio', { name: /south-east/i }))
    await user.click(within(compassDialog).getByRole('button', { name: /^lock direction$/i }))

    await screen.findByRole('dialog', { name: /feng shui onboarding/i })

    const summary = withinSection.getByTestId('room-direction-summary')
    expect(summary.textContent).toContain('Entrance → South-East')

    const stored = localStorage.getItem('fengshui:onboarding:v2:state')
    expect(stored).toContain('"direction":"southEast"')
  })
})
