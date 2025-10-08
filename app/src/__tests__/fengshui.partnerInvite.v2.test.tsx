import { describe, beforeEach, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FengShuiPage from '../pages/FengShui'
import { DerivedSnapshotProvider } from '../contexts/DerivedSnapshotContext'

type ActionSpy = { key: unknown; fn: ReturnType<typeof vi.fn> }

const actionSpies: ActionSpy[] = []
let latestMock: any = []
let existenceMock: { hasAny: boolean } | undefined

vi.mock('convex/react', () => ({
  useAction: (key: unknown) => {
    const fn = vi.fn(async () => undefined)
    actionSpies.push({ key, fn })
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

describe('FengShui onboarding v2 — partner invite', () => {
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

  async function openPartnerStep(user = userEvent.setup()) {
    renderPage()

    const modal = await screen.findByRole('dialog', { name: /feng shui onboarding/i })
    await user.click(within(modal).getByRole('radio', { name: /with a partner/i }))
    await user.click(within(modal).getByRole('button', { name: /continue/i }))

    const heading = await screen.findByRole('heading', { name: /partner details/i })
    const form = heading.closest('form')
    if (!form) throw new Error('expected partner form')
    return { user, form: within(form) }
  }

  it('keeps invite disabled until email and birthdate are valid', async () => {
    const { user, form } = await openPartnerStep()

    const inviteButton = form.getByRole('button', { name: /send invite & continue/i })
    expect(inviteButton).toBeDisabled()

    await user.type(form.getByLabelText(/partner email/i), 'sage')
    await user.type(form.getByLabelText(/birth date/i), '1990-02-03')

    expect(inviteButton).toBeDisabled()

    await user.clear(form.getByLabelText(/partner email/i))
    await user.type(form.getByLabelText(/partner email/i), 'sage@example.com')

    expect(inviteButton).not.toBeDisabled()

    await user.clear(form.getByLabelText(/birth date/i))
    await user.type(form.getByLabelText(/birth date/i), '19900203')

    expect(inviteButton).toBeDisabled()
  })

  it('submits partner invite payload with email, birthdate, inviteType and timezone only', async () => {
    const { user, form } = await openPartnerStep()

    await user.type(form.getByLabelText(/partner email/i), 'sage@example.com')
    await user.type(form.getByLabelText(/birth date/i), '1990-02-03')

    const inviteButton = form.getByRole('button', { name: /send invite & continue/i })
    await user.click(inviteButton)

    const called = actionSpies.find((spy) => spy.fn.mock.calls.length > 0)
    expect(called).toBeDefined()
    if (!called) throw new Error('expected sendPartnerInvite action to be called')

    expect(called.fn).toHaveBeenCalledWith({
      email: 'sage@example.com',
      birthdate: '1990-02-03',
      inviteType: 'fengshui',
      timezone: expect.any(String),
    })
  })
})
