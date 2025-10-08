import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FengShuiPromptBuilderForm, {
  type FengShuiPromptBuilderDraft,
} from '../components/fengshui/FengShuiPromptBuilderForm'

function createDraft(overrides: Partial<FengShuiPromptBuilderDraft> = {}): FengShuiPromptBuilderDraft {
  return {
    plan: 'free',
    livingSituation: 'partner',
    partner: {
      name: 'Li Wei',
      birthdate: '1991-09-12',
      birthTime: '08:30',
      gender: 'male',
      timezone: 'Asia/Hong_Kong',
    },
    rooms: [
      { area: 'bedroom', heading: 45 },
      { area: 'living', heading: 90 },
    ],
    focusAreas: ['career'],
    challenges: [],
    notes: '',
    ...overrides,
  }
}

describe('FengShuiPromptBuilderForm', () => {
  afterEach(() => {
    cleanup()
  })

  it('prefills user BaZi details and locks partner inputs until premium is selected', async () => {
    const draft = createDraft()
    const user = userEvent.setup()

    render(
      <FengShuiPromptBuilderForm
        initialValue={draft}
        onSubmit={vi.fn()}
      />,
    )

    expect(screen.getByRole('radio', { name: /living solo/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /with a partner/i })).toBeChecked()

    const partnerName = screen.getByLabelText(/partner name/i)
    expect(partnerName).not.toBeDisabled()
    expect(partnerName).toHaveValue('Li Wei')

    await user.click(screen.getByRole('radio', { name: /living solo/i }))

    expect(screen.queryByLabelText(/partner name/i)).not.toBeInTheDocument()
  })

  it('blocks submission until at least one room heading is provided', async () => {
    const draft = createDraft({
      livingSituation: 'solo',
      rooms: [
        { area: 'bedroom' },
        { area: 'living' },
      ],
    })
    const user = userEvent.setup()

    render(
      <FengShuiPromptBuilderForm
        initialValue={draft}
        onSubmit={vi.fn()}
      />,
    )

    const submitButton = screen.getByTestId('prompt-builder-submit') as HTMLButtonElement
    expect(submitButton).toBeDisabled()
    expect(screen.getByText(/add at least one room direction/i)).toBeInTheDocument()

    const bedroomHeading = screen.getAllByLabelText(/bedroom heading/i)[0]
    await user.clear(bedroomHeading)
    await user.type(bedroomHeading, '45')

    expect(submitButton).not.toBeDisabled()
    expect(screen.queryByText(/add at least one room direction/i)).not.toBeInTheDocument()
  })

  it('posts sanitized payload and locks submit while pending', async () => {
    const draft = createDraft({
      livingSituation: 'partner',
      focusAreas: ['career', 'health'],
      challenges: ['clutter'],
      notes: 'Keep plants hydrated',
      rooms: [
        { area: 'bedroom', heading: 12, label: 'Primary' },
        { area: 'living', heading: 240 },
      ],
    })
    let resolveSubmit: (() => void) | null = null
    const submitSpy = vi.fn(() => new Promise<void>((resolve) => {
      resolveSubmit = resolve
    }))
    const user = userEvent.setup()

    render(
      <FengShuiPromptBuilderForm
        initialValue={draft}
        onSubmit={submitSpy}
      />,
    )

    const submitButton = screen.getByTestId('prompt-builder-submit') as HTMLButtonElement
    await user.click(submitButton)

    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0]?.[0]).toMatchObject({
      plan: 'free',
      livingSituation: 'partner',
      partner: draft.partner,
      rooms: [
        { area: 'bedroom', heading: 12, label: 'Primary' },
        { area: 'living', heading: 240 },
      ],
      focusAreas: ['career', 'health'],
      challenges: ['clutter'],
      notes: 'Keep plants hydrated',
    })

    expect(submitButton).toBeDisabled()
    resolveSubmit?.()

    await waitFor(() => {
      expect(screen.getByTestId('prompt-builder-submit')).not.toBeDisabled()
    })
  })

  it('walks through wizard steps and submits after the final card', async () => {
    const draft = createDraft()
    const onSubmit = vi.fn(() => Promise.resolve())
    const user = userEvent.setup()

    render(
      <FengShuiPromptBuilderForm
        initialValue={draft}
        onSubmit={onSubmit}
        mode="wizard"
      />,
    )

    expect(screen.getByRole('heading', { name: /household setup/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /next/i }))
    expect(screen.getByRole('heading', { name: /partner profile/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /next/i }))
    expect(screen.getByRole('heading', { name: /rooms & compass directions/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /build prompt/i }))

    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})
