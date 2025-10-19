import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const relationshipsFixture = [
  {
    _id: 'relationships:1',
    name: 'Alya Chen',
    relationType: 'romantic',
    pairHash: 'pair-aly',
    compatibilityNarrative: {
      synergy: [
        {
          title: 'Shared Spark',
          insight: 'Adventure energy rises when you plan together.',
          action: 'Choose the next weekend escape before Friday.',
        },
      ],
      conflict: [
        {
          title: 'Tempo Gap',
          insight: 'Decisions stall when pacing expectations clash.',
          action: 'Book a midweek sync to rebalance momentum.',
        },
      ],
      provenance: {
        promptHash: 'hash-1',
        llmVersion: 'gemini-test',
        generatedAt: 1_706_000_000_000,
        cacheStatus: 'miss',
      },
    },
  },
  {
    _id: 'relationships:2',
    name: 'Anya Patel',
    relationType: 'friend',
    pairHash: 'pair-anya',
    compatibilityNarrative: {
      synergy: [
        {
          title: 'Creative Tandem',
          insight: 'Ideas land quickly when you riff side-by-side.',
          action: 'Host a 45-minute brainstorm to unlock your next project.',
        },
      ],
      conflict: [
        {
          title: 'Support Bandwidth',
          insight: 'Emotional labour tips unequal after long launches.',
          action: 'Name the support you need before the sprint begins.',
        },
      ],
      provenance: {
        promptHash: 'hash-2',
        llmVersion: 'gemini-test',
        generatedAt: 1_706_000_100_000,
        cacheStatus: 'miss',
      },
    },
  },
  {
    _id: 'relationships:3',
    name: 'Marcus Lee',
    relationType: 'family',
    pairHash: 'pair-marcus',
    compatibilityNarrative: {
      synergy: [
        {
          title: 'Steady Anchor',
          insight: 'Shared rituals keep the family pulse grounded.',
          action: 'Confirm the Sunday call before your week fills up.',
        },
      ],
      conflict: [
        {
          title: 'Unspoken Expectations',
          insight: 'Stress spikes when chores shift silently.',
          action: 'Pin a shared checklist for the coming month.',
        },
      ],
      provenance: {
        promptHash: 'hash-3',
        llmVersion: 'gemini-test',
        generatedAt: 1_706_000_200_000,
        cacheStatus: 'miss',
      },
    },
  },
]

const simulationHandlers: { tick?: () => void } = {}

vi.mock('d3-force', async () => {
  const forceMock = () => ({
    strength: vi.fn().mockReturnThis(),
    distance: vi.fn().mockReturnThis(),
    distanceMin: vi.fn().mockReturnThis(),
    distanceMax: vi.fn().mockReturnThis(),
    radius: vi.fn().mockReturnThis(),
    id: vi.fn().mockReturnThis(),
  })

  const simulation = {
    nodes: vi.fn().mockImplementation(function nodes(input: any[]) {
      simulation.__nodes = input
      return simulation
    }),
    force: vi.fn().mockReturnThis(),
    alpha: vi.fn().mockReturnThis(),
    alphaTarget: vi.fn().mockReturnThis(),
    restart: vi.fn().mockReturnThis(),
    stop: vi.fn(),
    on: vi.fn().mockImplementation((event: string, handler: () => void) => {
      simulationHandlers[event as keyof typeof simulationHandlers] = handler
      return simulation
    }),
    __nodes: [] as any[],
  }

  return {
    forceSimulation: vi.fn(() => simulation),
    forceManyBody: vi.fn(forceMock),
    forceCenter: vi.fn(() => forceMock()),
    forceCollide: vi.fn(forceMock),
    forceLink: vi.fn(() => ({ ...forceMock(), links: vi.fn().mockReturnThis() })),
    __simulation: simulation,
  }
})

vi.mock('convex/react', () => ({
  useQuery: () => relationshipsFixture,
  useMutation: () => vi.fn(),
  useAction: () => vi.fn(),
}))

vi.mock('@/hooks/useNavigationGuards', () => ({
  useNavigationGuards: () => ({ allowNavigation: true }),
}))

let originalClientWidth: PropertyDescriptor | undefined
let originalClientHeight: PropertyDescriptor | undefined

describe('Relationships graph workspace', () => {
  beforeEach(() => {
    originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
    originalClientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      value: 960,
    })
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      value: 640,
    })
  })

  afterEach(() => {
    cleanup()
    simulationHandlers.tick = undefined
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth)
    } else {
      delete (HTMLElement.prototype as any).clientWidth
    }
    if (originalClientHeight) {
      Object.defineProperty(HTMLElement.prototype, 'clientHeight', originalClientHeight)
    } else {
      delete (HTMLElement.prototype as any).clientHeight
    }
  })

  it('lays out relationships with D3 and supports keyboard navigation to update detail panel', async () => {
    const { default: RelationshipsPage } = await import('@/pages/Relationships')
    render(<RelationshipsPage />)

    const nodes = await screen.findAllByTestId('relationship-node')
    expect(nodes).toHaveLength(4)
    const relationshipNodes = nodes.filter((node) => node.getAttribute('data-self') !== 'true')
    expect(relationshipNodes).toHaveLength(3)

    const { __simulation } = await import('d3-force')
    const simNodes = (__simulation as any).__nodes as Array<{ _id: string; x?: number; y?: number }>
    expect(simNodes).toHaveLength(4)

    // Skip index 0 which is the self node anchored at the centre
    simNodes.slice(1).forEach((node, index) => {
      node.x = 120 + index * 80
      node.y = 180 + index * 40
    })
    simulationHandlers.tick?.()

    const repositioned = await screen.findAllByTestId('relationship-node')
    const repositionedRelationships = repositioned.filter((node) => node.getAttribute('data-self') !== 'true')
    expect(repositionedRelationships[0]?.getAttribute('style') ?? '').toContain('translate(120px, 180px)')
    expect(repositionedRelationships[1]?.getAttribute('style') ?? '').toContain('translate(200px, 220px)')

    const detail = await screen.findByTestId('relationship-detail')
    expect(detail.textContent).toContain('Alya Chen')
    expect(detail.textContent).toContain('Shared Spark')

    const user = userEvent.setup()
    await user.keyboard('{ArrowRight}')

    expect(screen.getByTestId('relationship-detail').textContent).toContain('Anya Patel')
    expect(screen.getByTestId('synergy-list').textContent).toContain('Creative Tandem')

    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('relationship-detail').textContent).toContain('Marcus Lee')
    expect(screen.getByTestId('conflict-list').textContent).toContain('Unspoken Expectations')
  })
})
