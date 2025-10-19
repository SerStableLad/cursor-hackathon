import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import type { ReactNode } from 'react'

import type { DerivedSnapshot } from '@/lib/zod-schemas/derived'

const sampleSnapshot: DerivedSnapshot = {
  pillars: {
    year: { stem: 'Jia', branch: 'Zi', hiddenStems: ['Jia'] },
    month: { stem: 'Yi', branch: 'Chou', hiddenStems: ['Yi'] },
    day: { stem: 'Bing', branch: 'Yin', hiddenStems: ['Bing'] },
  },
  dayMaster: 'Jia',
  elementScores: { wood: 60, fire: 15, earth: 10, metal: 8, water: 7 },
  imbalanceSummary: { dominant: ['wood'], lacking: ['metal'], comment: '' },
  nameAnalysis: {
    tiange: 1,
    dige: 1,
    renge: 1,
    waige: 1,
    zongge: 1,
    elementFromGrids: { wood: 1, fire: 1, earth: 3, metal: 2, water: 1 },
    auspicious: { tiange: true, dige: true, renge: true, waige: true, zongge: true },
  },
  accuracy: 'full',
}

vi.mock('convex/react', () => ({
  useAction: () => vi.fn(),
  useQuery: () => undefined,
  useMutation: () => vi.fn(),
}))

vi.mock('@/hooks/useOverview', () => ({
  useOverview: () => ({
    overview: {
      summary: 'Balanced elements invite steady momentum.',
      cards: [
        { category: 'health', headline: 'Care for vitality', insight: 'Stay hydrated.' },
        { category: 'wealth', headline: 'Track resources', insight: 'Review expenses.' },
        { category: 'career', headline: 'Share wins', insight: 'Celebrate progress.' },
        { category: 'relationships', headline: 'Reach out', insight: 'Send a note.' },
        { category: 'personalGrowth', headline: 'Reflect often', insight: 'Journal tonight.' },
      ],
    },
    loading: false,
    error: null,
  }),
}))

vi.mock('@/components/forecast/ElementHexagonChart', () => ({
  default: () => <div data-testid="element-hexagon" />,
}))

vi.mock('@/components/patterns/Explainer', () => ({
  default: ({ children }: { children: ReactNode }) => (
    <section data-testid="explainer">{children}</section>
  ),
}))

vi.mock('@/contexts/DerivedSnapshotContext', () => ({
  useDerivedSnapshot: () => ({
    snapshot: {
      version: 'v3',
      snapshotHash: 'test-hash',
      bazi: sampleSnapshot,
      ziwei: null,
      provenance: null,
    },
    setSnapshot: vi.fn(),
  }),
}))

describe('CharacterPage', () => {
  let originalShareFlag: string | undefined

  beforeEach(() => {
    originalShareFlag = import.meta.env.VITE_FEATURE_CHARACTER_CARD_SHARE
  })

  afterEach(() => {
    import.meta.env.VITE_FEATURE_CHARACTER_CARD_SHARE = originalShareFlag
    vi.resetModules()
    cleanup()
  })

  it('renders five BaZi character cards with share controls when the flag is enabled', async () => {
    import.meta.env.VITE_FEATURE_CHARACTER_CARD_SHARE = 'true'
    const { default: CharacterPage } = await import('@/pages/Character')

    render(<CharacterPage />)

    const cards = await screen.findAllByTestId('character-card')
    expect(cards).toHaveLength(5)

    for (const card of cards) {
      expect(within(card).getByText(/BaZi profile/i)).toBeInTheDocument()
    }

    expect(screen.getByText(/Balanced elements invite steady momentum/i)).toBeInTheDocument()
    expect(screen.getAllByText(/Focus Guidance/i)).toHaveLength(5)

    const shareButtons = screen.getAllByRole('button', { name: /Share .* card/i })
    expect(shareButtons).toHaveLength(5)
    expect(screen.queryByTestId('forecast-overview')).toBeNull()
  })

  it('hides share controls when the feature flag is disabled', async () => {
    import.meta.env.VITE_FEATURE_CHARACTER_CARD_SHARE = 'false'
    const { default: CharacterPage } = await import('@/pages/Character')

    render(<CharacterPage />)

    const cards = await screen.findAllByTestId('character-card')
    expect(cards).toHaveLength(5)
    expect(screen.queryByRole('button', { name: /Share .* card/i })).toBeNull()
    expect(screen.getAllByText(/Focus Guidance/i)).toHaveLength(5)
  })
})
