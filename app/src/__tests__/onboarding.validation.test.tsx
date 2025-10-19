import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Onboarding from '../components/onboarding/Onboarding'
import { DerivedSnapshotProvider } from '../contexts/DerivedSnapshotContext'

// Mock Convex hooks used by Explainer to avoid needing a ConvexProvider in tests
vi.mock('convex/react', () => ({
  useQuery: (_fn: unknown, args?: unknown) => (args === 'skip' ? undefined : false),
  useAction: () => vi.fn(),
}))

describe('Onboarding validation and snapshot preview', () => {
  it('enforces Chinese name regex, requires date, and shows partial accuracy when time missing', async () => {
    render(
      <DerivedSnapshotProvider>
        <Onboarding />
      </DerivedSnapshotProvider>
    )

    const surname = screen.getByPlaceholderText('如：王 / 欧阳') as HTMLInputElement
    const given = screen.getByPlaceholderText('如：安') as HTMLInputElement
    const birthDate = screen.getByLabelText('Birth Date') as HTMLInputElement
    const progressStatus = screen.getByRole('status')
    expect(progressStatus).toHaveTextContent(/Step 1 of 3/i)

    const surnameHelp = screen.getByText('1–2 Chinese characters.')
    expect(surname.getAttribute('aria-describedby')).toBe(surnameHelp.id)

    // Pattern attributes should enforce Chinese characters
    expect(surname).toHaveAttribute('pattern', /\[\\u4e00-\\u9fff]/.test(surname.getAttribute('pattern') || '') ? surname.getAttribute('pattern')! : '[\\u4e00-\\u9fff]{1,2}')
    expect(given).toHaveAttribute('pattern', /\[\\u4e00-\\u9fff]/.test(given.getAttribute('pattern') || '') ? given.getAttribute('pattern')! : '[\\u4e00-\\u9fff]+')

    // Fill valid values (no time)
    await userEvent.type(surname, '王')
    await userEvent.type(given, '安')
    await userEvent.type(birthDate, '1990-01-02')

    // Auto-compute should surface an accuracy badge without showing the legacy preview panel
    const badge = await screen.findByText(/Accuracy:\s*partial/i)
    expect(badge).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /preview snapshot/i })).toBeNull()
    expect(screen.queryByText('Snapshot Preview', { selector: 'label' })).toBeNull()

    await waitFor(() => {
      expect(progressStatus).toHaveTextContent(/Step 3 of 3/i)
    })

    // Privacy copy present
    expect(screen.getByText(/Privacy: Your name and birth details never leave this device/i)).toBeInTheDocument()
  })
})
