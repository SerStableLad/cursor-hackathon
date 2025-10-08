import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import FengShuiCards, { type FengShuiAreaGroup } from '../components/fengshui/FengShuiCards'

function Harness({ groups, onOpenPromptBuilder }: { groups: FengShuiAreaGroup[]; onOpenPromptBuilder?: () => void }) {
  const [flipped, setFlipped] = useState<Record<string, boolean>>({})

  return (
    <FengShuiCards
      groups={groups}
      flippedAreas={flipped}
      onToggle={(area) => {
        setFlipped((prev) => ({ ...prev, [area]: !prev[area] }))
      }}
      onOpenPromptBuilder={onOpenPromptBuilder ?? vi.fn()}
    />
  )
}

describe('FengShui cards v2', () => {
  function baseGroups(): FengShuiAreaGroup[] {
    return [
      {
        area: 'entrance',
        label: 'Entrance',
        direction: 'southEast',
        captured: true,
        isShared: false,
        recommendations: [
          { area: 'entrance', action: 'Sweep daily', rationale: 'Keeps qi flowing', priority: 2 },
          { area: 'entrance', action: 'Lantern glow', rationale: 'Fire welcomes guests', priority: 1, element: '🔥' },
        ],
      },
      {
        area: 'bedroom',
        label: 'Master Bedroom',
        direction: 'north',
        captured: true,
        isShared: true,
        recommendations: [
          { area: 'bedroom', action: 'Soft lighting', rationale: 'Fire nourishes harmony', priority: 1, element: '🔥' },
        ],
      },
      {
        area: 'kitchen',
        label: 'Kitchen',
        direction: 'west',
        captured: true,
        isShared: false,
        recommendations: [],
      },
    ]
  }

  it('renders one accessible card per captured area with direction chips', () => {
    const groups = baseGroups()
    render(<Harness groups={groups} />)

    const toggles = screen.getAllByRole('button', { name: /show recommendations for/i })
    expect(toggles).toHaveLength(3)

    expect(within(toggles[0]).getByTestId('area-entrance-direction')).toHaveTextContent('Direction South-East')
    expect(within(toggles[1]).getByTestId('area-bedroom-direction')).toHaveTextContent('Direction North')
  })

  it('orders recommendations by priority and shows chips on flip', async () => {
    const user = userEvent.setup()
    const groups = baseGroups()
    render(<Harness groups={groups} />)

    const bedroomToggle = screen.getAllByRole('button', { name: /show recommendations for master bedroom/i })[0]
    await user.click(bedroomToggle)

    expect(bedroomToggle).toHaveAttribute('aria-label', expect.stringMatching(/hide recommendations for master bedroom/i))

    const items = within(bedroomToggle).getAllByRole('listitem')
    expect(items).toHaveLength(1)
    expect(within(items[0]).getByLabelText(/priority\s*1/i)).toBeInTheDocument()
    expect(within(items[0]).getByLabelText(/element\s+fire/i)).toBeInTheDocument()
  })

  it('filters out uncaptured areas', () => {
    const groups = baseGroups().concat([
      {
        area: 'study',
        label: 'Study',
        direction: 'unknown',
        captured: false,
        isShared: false,
        recommendations: [
          { area: 'study', action: 'Open window', rationale: 'Air refresh', priority: 1 },
        ],
      },
    ])

    render(<Harness groups={groups} />)

    const toggles = screen.getAllByRole('button')
    const labels = toggles.map((toggle) => toggle.getAttribute('aria-label') ?? '')
    expect(labels.some((label) => /study/i.test(label))).toBe(false)
  })

  it('shows empty state with CTA when no recommendations exist', async () => {
    const user = userEvent.setup()
    const onOpenPromptBuilder = vi.fn()
    render(
      <Harness
        groups={[]}
        onOpenPromptBuilder={onOpenPromptBuilder}
      />,
    )

    const emptyState = screen.getByRole('status', { name: /no feng shui guidance yet/i })
    expect(emptyState).toBeInTheDocument()

    const cta = within(emptyState).getByRole('button', { name: /open guided prompt builder/i })
    await user.click(cta)
    expect(onOpenPromptBuilder).toHaveBeenCalledTimes(1)
  })
})
