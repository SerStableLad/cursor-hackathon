import { describe, beforeEach, afterEach, it, expect, vi } from 'vitest'
import { cleanup, render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FengShuiPage from '../pages/FengShui'
import { DerivedSnapshotProvider } from '../contexts/DerivedSnapshotContext'

const actionSpies: Array<ReturnType<typeof vi.fn>> = []
let latestMock: any = []

vi.mock('convex/react', () => ({
  useAction: () => {
    const fn = vi.fn(async () => undefined)
    actionSpies.push(fn)
    return fn
  },
  useQuery: () => latestMock,
  useMutation: () => vi.fn(),
}))

describe('FengShui recommendation display', () => {
  beforeEach(() => {
    localStorage.clear()
    actionSpies.length = 0
    latestMock = []
  })

  afterEach(() => {
    cleanup()
  })

  function renderPage() {
    return render(
      <DerivedSnapshotProvider>
        <FengShuiPage />
      </DerivedSnapshotProvider>
    )
  }

  it('shows metadata chips when data is available and hides optional chips without data', async () => {
    const persistedState = {
      livingSituation: 'partner',
      rooms: [
        { area: 'bedroom', heading: 42, direction: 'northEast' },
        { area: 'office', heading: 275, direction: 'west' },
      ],
      focusAreas: ['career'],
      challenges: ['sleep'],
    }
    localStorage.setItem('fengshui:onboarding:v2', '1')
    localStorage.setItem('fengshui:onboarding:v2:state', JSON.stringify(persistedState))

    latestMock = [
      {
        areasKey: 'test',
        areas: [
          {
            _id: 'area1',
            area: 'bedroom',
            direction: 'northEast',
            label: 'Primary Bedroom',
            updatedAt: Date.now(),
            recos: [
              {
                _id: 'reco1',
                action: 'Layer warm lighting',
                explainer: 'Fire nourishes Wood day master',
                element: '🔥',
                priority: 1,
              },
              {
                _id: 'reco2',
                action: 'Air the room each morning',
                explainer: 'Invites fresh qi circulation',
                priority: 2,
              },
            ],
          },
          {
            _id: 'area2',
            area: 'office',
            direction: 'west',
            label: 'Studio Office',
            updatedAt: Date.now(),
            recos: [
              {
                _id: 'reco3',
                action: 'Hide charging cables',
                explainer: 'Metal remains orderly when clutter is concealed',
                priority: 3,
              },
            ],
          },
        ],
        recos: [
          { area: 'bedroom', action: 'Layer warm lighting', rationale: 'Fire nourishes Wood day master', element: '🔥', priority: 1 },
          { area: 'bedroom', action: 'Air the room each morning', rationale: 'Invites fresh qi circulation', priority: 2 },
          { area: 'office', action: 'Hide charging cables', rationale: 'Metal remains orderly when clutter is concealed', priority: 3 },
          { area: 'office', action: 'Diffuse rosemary oil mid-day', rationale: 'Keeps focus sharp without overstimulating fire', priority: 4 },
          { area: 'office', action: 'Add live plant by window', rationale: 'Wood lifts stagnant metal energy', element: '🪵', priority: 5 },
          { area: 'office', action: 'Close work with gratitude note', rationale: 'Earth grounds the day before rest', priority: 6 },
        ],
      },
    ]

    const user = userEvent.setup()

    renderPage()

    const toggle = await screen.findByRole('button', { name: /show recommendations for primary bedroom/i })
    await user.click(toggle)

    const items = await within(toggle).findAllByRole('listitem')
    const first = items[0]
    const second = items[1]

    expect(within(first).getByLabelText(/priority\s*1/i)).toBeInTheDocument()
    expect(within(first).getByLabelText(/element\s+fire/i)).toBeInTheDocument()

    expect(within(second).getByLabelText(/priority\s*2/i)).toBeInTheDocument()
    expect(within(second).queryByLabelText(/element/i)).toBeNull()
  })

  it('shows the onboarding modal when onboarding not completed and no recommendations exist yet', async () => {
    localStorage.setItem('fengshui:onboarding:v2', '1')
    localStorage.setItem('fengshui:onboarding:v2:state', JSON.stringify({
      livingSituation: 'solo',
      rooms: [],
      focusAreas: [],
      challenges: [],
    }))

    latestMock = []

    renderPage()

    expect(await screen.findByRole('dialog', { name: /feng shui onboarding/i })).toBeInTheDocument()
    expect(screen.queryByTestId('fengshui-recos')).toBeNull()
  })

  it('closes the onboarding modal after completion and generates recommendations', async () => {
    const completedState = {
      livingSituation: 'solo',
      rooms: [
        { area: 'entrance', heading: 12, direction: 'north' },
        { area: 'bedroom', heading: 42, direction: 'northEast' },
        { area: 'kitchen', heading: 180, direction: 'south' },
        { area: 'study', heading: 275, direction: 'west' },
      ],
      focusAreas: ['rest'],
      challenges: [],
    }
    localStorage.setItem('fengshui:onboarding:v2', '1')
    localStorage.setItem('fengshui:onboarding:v2:completed', '1')
    localStorage.setItem('fengshui:onboarding:v2:state', JSON.stringify(completedState))

    latestMock = []

    renderPage()

    await waitFor(() => {
      expect(actionSpies.some((spy) => spy.mock.calls.length > 0)).toBe(true)
    })

    expect(screen.queryByRole('dialog', { name: /feng shui onboarding/i })).toBeNull()
  })

  it('does not trigger generation before onboarding is completed', async () => {
    localStorage.removeItem('fengshui:onboarding:v2:completed')
    latestMock = []

    renderPage()

    await screen.findByRole('dialog', { name: /feng shui onboarding/i })
    expect(actionSpies.some((spy) => spy.mock.calls.length > 0)).toBe(false)
  })
})
