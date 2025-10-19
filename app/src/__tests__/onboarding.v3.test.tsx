import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Onboarding from '../components/onboarding/Onboarding'
import { DerivedSnapshotProvider } from '../contexts/DerivedSnapshotContext'
import { hashString } from '../lib/hash'

const actionMock = vi.fn()
const pushPathMock = vi.fn(() => true)
const replacePathMock = vi.fn(() => true)

vi.mock('convex/react', () => ({
  useAction: () => actionMock,
  useQuery: (_fn: unknown, args?: unknown) => {
    if (args === 'skip') return undefined
    return false
  },
  useMutation: () => vi.fn(),
}))

vi.mock('@/lib/navigation', () => ({
  pushPath: (...args: any[]) => pushPathMock(...args),
  replacePath: (...args: any[]) => replacePathMock(...args),
}))

describe('Onboarding v3 unified snapshot flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    actionMock.mockReset()
    pushPathMock.mockReturnValue(true)
    replacePathMock.mockReturnValue(true)
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function renderOnboarding() {
    return render(
      <DerivedSnapshotProvider>
        <Onboarding />
      </DerivedSnapshotProvider>,
    )
  }

  it('hashes birth data, calls aiSnapshot.generate, stores snapshot, and navigates to forecast', async () => {
    const mockResponse = {
      snapshotHash: 'snap-123',
      baziData: {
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
      },
      ziweiData: {
        accuracy: 'full',
        pillars: [{ name: 'Destiny', element: 'Wood', outlook: 'Growing influence.' }],
        keyPalaces: [{ palace: 'Career', highlight: 'Momentum builds', recommendation: 'Document your wins.' }],
        weeklyTimeline: [
          {
            weekOf: '2025-01-06',
            theme: 'Foundations',
            focus: 'Clarify priorities',
            action: 'Block time for planning',
            sourceAttribution: [{ label: 'Zi Wei timing', source: 'ziwei' }],
          },
        ],
        provenance: { promptHash: 'prompt-hash', llmVersion: 'gemini-2.5-flash', generatedAt: 1706000000000 },
      },
      provenance: { promptHash: 'prompt-hash', llmVersion: 'gemini-2.5-flash', generatedAt: 1706000000000 },
    }
    actionMock.mockResolvedValue(mockResponse)

    renderOnboarding()
    const user = userEvent.setup()

    const surname = screen.getByPlaceholderText('如：王 / 欧阳') as HTMLInputElement
    const given = screen.getByPlaceholderText('如：安') as HTMLInputElement
    const birthDate = screen.getByLabelText('Birth Date') as HTMLInputElement
    const birthTime = screen.getByLabelText('Birth Time (optional)') as HTMLInputElement

    await user.type(surname, '王')
    await user.type(given, '安')
    await user.type(birthDate, '1990-01-02')
    await user.type(birthTime, '07:30')

    const accuracyBadge = await screen.findByText(/Accuracy:\s*full/i)
    expect(accuracyBadge).toBeInTheDocument()
    expect(actionMock).not.toHaveBeenCalled()

    const continueButton = screen.getByRole('button', { name: /continue to forecast/i })
    await user.click(continueButton)

    await waitFor(() => {
      expect(actionMock).toHaveBeenCalledTimes(1)
    })

    const payload = actionMock.mock.calls[0]?.[0] as { hashedBirth: Record<string, string>; baziData: unknown }
    expect(payload).toBeDefined()
    expect(payload.hashedBirth).toEqual({
      surname: hashString('王'),
      givenName: hashString('安'),
      birthDate: hashString('1990-01-02'),
      birthTime: hashString('07:30'),
    })

    await waitFor(() => {
      expect(pushPathMock).toHaveBeenCalledWith('/forecast', { state: {} })
    })

    const stored = localStorage.getItem('snapshot.v3')
    expect(stored).toBeTruthy()
    if (!stored) throw new Error('expected snapshot.localStorage entry')
    const parsed = JSON.parse(stored)
    expect(parsed.snapshotHash).toBe('snap-123')
    expect(parsed.ziwei).toEqual(mockResponse.ziweiData)

    expect(replacePathMock).not.toHaveBeenCalled()
  })
})
