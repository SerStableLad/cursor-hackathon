import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { addDays, format } from 'date-fns'
import ForecastTimeline, { type WeeklyForecastCard } from '@/components/forecast/ForecastTimeline'
import DailyTasksPanel from '@/components/forecast/DailyTasksPanel'

function makeWeeks(count: number): WeeklyForecastCard[] {
  const anchor = new Date(Date.UTC(2025, 0, 6))
  return Array.from({ length: count }).map((_, index) => {
    const start = addDays(anchor, index * 7)
    const end = addDays(start, 6)
    const weekStart = format(start, 'yyyy-MM-dd')
    const weekEnd = format(end, 'yyyy-MM-dd')
    return {
      weekStart,
      weekEnd,
      weekHash: `week-${index}`,
      insights: {
        categories: [
          {
            category: 'health',
            summary: `Summary ${index}`,
            dos: ['Hydrate'],
            donts: ['Skip warm-ups'],
            opportunities: ['Practice mindfulness'],
            risks: [`Risk ${index}`],
            events: [{ event: `Event ${index}`, chance: 65 }],
          },
        ],
      },
      promptHash: null,
      llmVersion: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
  })
}

describe('Forecast timeline components', () => {
  it('renders a 12-week timeline and triggers refresh', () => {
    const weeks = makeWeeks(3)
    const onSelectWeek = vi.fn()
    const onRefreshWeek = vi.fn()

    render(
      <ForecastTimeline
        weeks={weeks}
        selectedWeekHash={weeks[1].weekHash}
        onSelectWeek={onSelectWeek}
        onRefreshWeek={onRefreshWeek}
      />,
    )

    expect(screen.getByText('3-Week Zi Wei Outlook')).toBeInTheDocument()
    expect(screen.getByText(/Summary 1/)).toBeInTheDocument()
    expect(screen.queryByText(/Summary 0/)).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId('timeline-prev'))
    fireEvent.click(screen.getByTestId('timeline-next'))

    fireEvent.click(screen.getByTestId('timeline-refresh'))
    expect(onSelectWeek).toHaveBeenNthCalledWith(1, weeks[0].weekHash)
    expect(onSelectWeek).toHaveBeenNthCalledWith(2, weeks[2].weekHash)
    expect(onRefreshWeek).toHaveBeenCalledTimes(1)
    expect(onRefreshWeek).toHaveBeenCalledWith(weeks[1].weekStart)
  })

  it('shows provenance tooltip for daily tasks', async () => {
    render(
      <DailyTasksPanel
        taskDate="2025-01-06"
        tasks={[
          {
            _id: 'task-1',
            taskText: 'Ground with breathwork',
            done: false,
            provenance: {
              bazi: ['Day Master Jia — wood dominant'],
              ziwei: ['Health — Maintain steady breath to balance this week'],
            },
          },
        ]}
      />,
    )

    const trigger = screen.getByTestId('provenance-trigger-task-1')
    fireEvent.mouseEnter(trigger)

    await waitFor(() => {
      expect(screen.getByTestId('provenance-tooltip-task-1')).toBeInTheDocument()
    })

    expect(screen.getByText(/Day Master Jia/i)).toBeInTheDocument()
    expect(screen.getByText(/Maintain steady breath/i)).toBeInTheDocument()
  })
})
