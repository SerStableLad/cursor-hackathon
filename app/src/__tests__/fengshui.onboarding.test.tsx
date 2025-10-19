import { describe, beforeEach, afterEach, it, expect, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FengShuiPage from '../pages/FengShui'
import { DerivedSnapshotProvider } from '../contexts/DerivedSnapshotContext'

const actionSpies: Array<ReturnType<typeof vi.fn>> = []
let latestMock: any = []
let existenceMock: { hasAny: boolean } | undefined

const sampleBaziSnapshot = {
  pillars: {
    year: { stem: 'Jia', branch: 'Zi', hiddenStems: ['Jia'] },
    month: { stem: 'Yi', branch: 'Chou', hiddenStems: ['Yi'] },
    day: { stem: 'Bing', branch: 'Yin', hiddenStems: ['Bing'] },
  },
  dayMaster: 'Jia',
  elementScores: { wood: 50, fire: 20, earth: 10, metal: 10, water: 10 },
  imbalanceSummary: { dominant: ['wood'], lacking: ['earth'], comment: '' },
  nameAnalysis: {
    tiange: 1,
    dige: 1,
    renge: 1,
    waige: 1,
    zongge: 1,
    elementFromGrids: { wood: 1, fire: 1, earth: 1, metal: 1, water: 1 },
    auspicious: { tiange: true, dige: true, renge: true, waige: true, zongge: true },
  },
  accuracy: 'partial',
} as const

async function findModalWithContinueButton() {
  const dialogs = await screen.findAllByRole('dialog', { name: /feng shui onboarding/i })
  const modal = dialogs.find((dialog) => within(dialog).queryByRole('button', { name: /continue/i }))
  if (!modal) throw new Error('expected onboarding modal with a Continue button')
  return modal
}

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

describe('FengShui mini onboarding', () => {
  beforeEach(() => {
    localStorage.clear()
    actionSpies.length = 0
    latestMock = []
    existenceMock = { hasAny: false }
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  function renderPage() {
    return render(
      <DerivedSnapshotProvider>
        <FengShuiPage />
      </DerivedSnapshotProvider>
    )
  }

  it('shows onboarding modal for first visit and Skip persists dismissal', async () => {
    const utils = renderPage()

    const modal = await screen.findByRole('dialog', { name: /feng shui onboarding/i })
    expect(modal).toBeInTheDocument()

    const skip = screen.getByRole('button', { name: /skip/i })
    await userEvent.click(skip)

    expect(localStorage.getItem('fengshui:onboarding:v2')).toBe('1')
    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /feng shui onboarding/i })).toBeInTheDocument()
    })

    utils.unmount()

    renderPage()
    await waitFor(() => {
      expect(screen.queryAllByRole('dialog', { name: /feng shui onboarding/i })).toHaveLength(1)
    })
  })

  it('persists living situation selection and toggles partner guidance copy', async () => {
    const utils = renderPage()

    const initialModal = await findModalWithContinueButton()
    const partnerOption = within(initialModal).getByRole('radio', { name: /with a partner/i })
    const soloOption = within(initialModal).getByRole('radio', { name: /living solo/i })

    expect(soloOption).toBeChecked()
    expect(partnerOption).not.toBeChecked()
    expect(screen.queryByText(/partner guidance includes/i)).not.toBeInTheDocument()

    await userEvent.click(partnerOption)

    expect(partnerOption).toBeChecked()
    expect(screen.getByText(/partner guidance includes/i)).toBeInTheDocument()
    expect(localStorage.getItem('fengshui:onboarding:v2:state')).toContain('"livingSituation":"partner"')

    utils.unmount()

    renderPage()

    const rerenderedModal = await findModalWithContinueButton()
    const partnerOptionAfter = within(rerenderedModal).getByRole('radio', { name: /with a partner/i })
    const soloOptionAfter = within(rerenderedModal).getByRole('radio', { name: /living solo/i })

    expect(partnerOptionAfter).toBeChecked()
    expect(soloOptionAfter).not.toBeChecked()
    expect(screen.getByText(/partner guidance includes/i)).toBeInTheDocument()

    await userEvent.click(soloOptionAfter)

    expect(soloOptionAfter).toBeChecked()
    await waitFor(() => {
      expect(screen.queryByText(/partner guidance includes/i)).not.toBeInTheDocument()
    })
    expect(localStorage.getItem('fengshui:onboarding:v2:state')).toContain('"livingSituation":"solo"')
  })

  it('requires partner details before continuing and triggers invite action', async () => {
    latestMock = []
    const user = userEvent.setup()
    renderPage()

    const modal = await findModalWithContinueButton()
    await user.click(within(modal).getByRole('radio', { name: /with a partner/i }))
    await user.click(within(modal).getByRole('button', { name: /continue/i }))

    const partnerHeading = await screen.findByRole('heading', { name: /partner details/i })
    expect(partnerHeading).toBeInTheDocument()

    const partnerForm = partnerHeading.closest('form') as HTMLElement
    const partnerFields = within(partnerForm)

    const sendInvite = partnerFields.getByRole('button', { name: /send invite & continue/i })
    expect(sendInvite).toBeDisabled()

    await user.type(partnerFields.getByLabelText(/partner email/i), 'sage@example.com')
    await user.type(partnerFields.getByLabelText(/birth date/i), '1990-02-03')

    expect(sendInvite).not.toBeDisabled()

    await user.click(sendInvite)

    const calledSpy = actionSpies.find((spy) => spy.mock.calls.length > 0)
    expect(calledSpy).toBeDefined()
    if (!calledSpy) throw new Error('expected action to be called')
    expect(calledSpy.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        email: 'sage@example.com',
        birthdate: '1990-02-03',
        timezone: expect.any(String),
        inviteType: 'fengshui',
      }),
    )

    expect(await screen.findByRole('heading', { name: /room & compass setup/i })).toBeInTheDocument()
  })

  it('skips partner details when living solo', async () => {
    latestMock = []
    const user = userEvent.setup()
    renderPage()

    const modal = await findModalWithContinueButton()
    await user.click(within(modal).getByRole('button', { name: /continue/i }))

    const roomHeadings = await screen.findAllByRole('heading', { name: /room & compass setup/i })
    expect(roomHeadings.length).toBeGreaterThan(0)
    expect(screen.queryByRole('heading', { name: /partner details/i })).not.toBeInTheDocument()
    expect(actionSpies.every((spy) => spy.mock.calls.length === 0)).toBe(true)
  })

  it('captures room compass direction via modal and surfaces summary', async () => {
    latestMock = []
    const user = userEvent.setup()

    renderPage()

    const modal = await findModalWithContinueButton()
    await user.click(within(modal).getByRole('button', { name: /continue/i }))

    await waitFor(() => {
      expect(screen.getAllByRole('dialog', { name: /feng shui onboarding/i }).length).toBeGreaterThan(0)
    })
    const [onboardingDialog] = screen.getAllByRole('dialog', { name: /feng shui onboarding/i })
    const captureButtons = within(onboardingDialog).getAllByRole('button', { name: /capture direction/i })
    expect(captureButtons.length).toBeGreaterThan(0)

    await user.click(captureButtons[0])

    const compassDialog = await screen.findByRole('dialog', { name: /capture your compass heading/i })

    await user.click(within(compassDialog).getByRole('radio', { name: /south-east/i }))

    await user.click(within(compassDialog).getByRole('button', { name: /^lock direction$/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /capture your compass heading/i })).not.toBeInTheDocument()
    })

    const summary = within(onboardingDialog).getByTestId('room-direction-summary')
    expect(summary.textContent).toMatch(/south-east/i)

    const persisted = localStorage.getItem('fengshui:onboarding:v2:state')
    expect(persisted).toContain('"rooms"')
    expect(persisted).toMatch(/"direction":"southEast"/)

    const pageIndicator = await screen.findByTestId('compass-indicator')
    expect(pageIndicator.textContent).toMatch(/south-east/i)
  })

  it('forces onboarding when no recommendations exist even after skip', async () => {
    latestMock = []
    renderPage()

    const initialModals = await screen.findAllByRole('dialog', { name: /feng shui onboarding/i })
    const modalWithSkip = initialModals.find((dialog) => within(dialog).queryByRole('button', { name: /skip/i }))
    expect(modalWithSkip).toBeDefined()
    if (!modalWithSkip) throw new Error('expected onboarding modal with Skip button')
    await userEvent.click(within(modalWithSkip).getByRole('button', { name: /skip/i }))

    const secondModals = await screen.findAllByRole('dialog', { name: /feng shui onboarding/i })
    const modalAfterSkip = secondModals.find((dialog) => within(dialog).queryByRole('button', { name: /continue/i }))
    expect(modalAfterSkip).toBeDefined()
    if (!modalAfterSkip) throw new Error('expected onboarding modal requiring completion')
  })

  it('dismisses forced onboarding after finishing setup', async () => {
    latestMock = []
    const user = userEvent.setup()

    renderPage()

    const modal = await findModalWithContinueButton()
    await user.click(within(modal).getByRole('button', { name: /continue/i }))

    await waitFor(() => {
      const all = screen.getAllByRole('dialog', { name: /feng shui onboarding/i })
      expect(all.length).toBeGreaterThan(0)
    })
    const dialogs = screen.getAllByRole('dialog', { name: /feng shui onboarding/i })
    const roomsDialog = dialogs.find((dialog) =>
      within(dialog).queryByRole('button', { name: /^finish$/i }) != null,
    )
    expect(roomsDialog).toBeDefined()
    if (!roomsDialog) throw new Error('expected onboarding rooms step dialog')
    const finish = within(roomsDialog).getByRole('button', { name: /^finish$/i })
    await user.click(finish)

    await waitFor(() => {
      expect(screen.queryAllByRole('dialog', { name: /feng shui onboarding/i })).toHaveLength(0)
    })

    expect(localStorage.getItem('fengshui:onboarding:v2:completed')).toBe('1')
  })

  it('opens the guided prompt builder modal on demand', async () => {
    localStorage.setItem('snapshot.v3', JSON.stringify({
      version: 'v3',
      snapshotHash: 'test-snapshot',
      bazi: sampleBaziSnapshot,
      ziwei: null,
      provenance: null,
    }))
    localStorage.setItem('fengshui:onboarding:v2', '1')
    localStorage.setItem('fengshui:onboarding:v2:completed', '1')
    localStorage.setItem('fengshui:onboarding:v2:state', JSON.stringify({
      livingSituation: 'solo',
      rooms: [
        { area: 'bedroom', heading: 42, direction: 'northEast' },
      ],
      focusAreas: [],
      challenges: [],
    }))

    latestMock = []
    const user = userEvent.setup()

    renderPage()

    const openButton = await screen.findByRole('button', { name: /open guided prompt builder/i })
    await user.click(openButton)

    const modal = await screen.findByRole('dialog', { name: /prompt builder/i })
    expect(modal).toBeInTheDocument()

    await user.click(within(modal).getByRole('button', { name: /close/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /prompt builder/i })).toBeNull()
    })
  })

})
