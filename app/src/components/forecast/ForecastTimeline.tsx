import { format, parseISO } from 'date-fns'
import Button from '@/components/ui/button'
import Card from '@/components/ui/card'
import type { CategoryInsight, EventLikelihood } from '@/lib/zod-schemas/forecast'

export type WeeklyForecastCard = {
  weekStart: string
  weekEnd: string
  weekHash: string
  insights: {
    categories: CategoryInsight[]
  } | null
  promptHash?: string | null
  llmVersion?: string | null
  createdAt?: number | null
  updatedAt?: number | null
}

type ForecastTimelineProps = {
  weeks: WeeklyForecastCard[]
  selectedWeekHash?: string | null
  onSelectWeek?: (weekHash: string) => void
  onRefreshWeek?: (weekStart: string) => Promise<void> | void
  refreshing?: boolean
}

export default function ForecastTimeline({
  weeks,
  selectedWeekHash,
  onSelectWeek,
  onRefreshWeek,
  refreshing = false,
}: ForecastTimelineProps) {
  if (!weeks || weeks.length === 0) {
    return (
      <section className="flex flex-col gap-4" aria-label="weekly forecast" data-testid="forecast-timeline">
        <Card>
          <Card.Body>
            <p className="text-sm text-muted-foreground">No weekly forecasts available yet. Generate one to get started.</p>
          </Card.Body>
        </Card>
      </section>
    )
  }

  const selectedIndex = Math.max(
    0,
    selectedWeekHash ? weeks.findIndex((week) => week.weekHash === selectedWeekHash) : 0,
  )
  const currentIndex = selectedIndex === -1 ? 0 : selectedIndex
  const selected = weeks[currentIndex] ?? weeks[0]
  const start = safeParseToDate(selected.weekStart)
  const end = safeParseToDate(selected.weekEnd)
  const formattedRange = `${format(start, 'MMM d')} – ${format(end, 'MMM d')}`
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex < weeks.length - 1
  const categories = selected.insights?.categories ?? []
  const hasInsights = categories.length > 0

  const goToIndex = (nextIndex: number) => {
    const target = weeks[nextIndex]
    if (target) onSelectWeek?.(target.weekHash)
  }

  return (
    <section className="flex flex-col gap-4" aria-label="weekly forecast" data-testid="forecast-timeline">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">3-Week Zi Wei Outlook</h2>
          <p className="text-sm text-muted-foreground">Navigate week by week; forecasts refresh with AI Zi Wei timing.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => goToIndex(Math.max(0, currentIndex - 1))}
            disabled={!hasPrev}
            data-testid="timeline-prev"
          >
            Previous
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => goToIndex(Math.min(weeks.length - 1, currentIndex + 1))}
            disabled={!hasNext}
            data-testid="timeline-next"
          >
            Next
          </Button>
          {selected && onRefreshWeek ? (
            <Button
              variant="ghost"
              size="sm"
              data-testid="timeline-refresh"
              onClick={() => onRefreshWeek(selected.weekStart)}
              disabled={refreshing}
            >
              {refreshing ? 'Refreshing…' : 'Refresh week'}
            </Button>
          ) : null}
        </div>
      </div>

      <Card data-testid="forecast-week-card">
        <Card.Body className="flex flex-col gap-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Week of {format(start, 'MMM d, yyyy')}</p>
            <p className="text-sm text-muted-foreground">{formattedRange}</p>
          </div>

          {refreshing ? (
            <p className="text-sm text-muted-foreground">Refreshing AI guidance…</p>
          ) : hasInsights ? (
            <div className="flex flex-col gap-3">
              {categories.map((insight) => (
                <CategoryCard key={insight.category} insight={insight} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No AI forecast yet for this week. Refresh to generate Zi Wei timing insights.
            </p>
          )}
        </Card.Body>
      </Card>
    </section>
  )
}

function CategoryCard({ insight }: { insight: CategoryInsight }) {
  const label = formatCategoryName(insight.category)
  const risk = insight.risks?.[0] ?? null
  const focus = (insight.dos ?? []).slice(0, 3)
  const avoid = (insight.donts ?? []).slice(0, 2)
  const events = (insight.events ?? []).slice(0, 2)

  return (
    <div className="rounded-lg border border-border bg-surface p-4" data-testid={`forecast-category-${insight.category}`}>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm text-foreground">{insight.summary}</p>
      {risk ? <p className="mt-2 text-xs text-muted-foreground">{risk}</p> : null}
      {focus.length > 0 ? <InsightGroup label="Focus" items={focus} groupKey={`${insight.category}-focus`} /> : null}
      {avoid.length > 0 ? <InsightGroup label="Avoid" items={avoid} groupKey={`${insight.category}-avoid`} /> : null}
      {events.length > 0 ? (
        <div className="mt-3 text-xs text-muted-foreground" data-testid={`forecast-category-${insight.category}-events`}>
          <p className="font-semibold text-foreground">Signals</p>
          <div className="mt-1 flex flex-col gap-1">
            {events.map((event, index) => (
              <EventLine key={`${insight.category}-event-${index}`} event={event} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function InsightGroup({ label, items, groupKey }: { label: string; items: string[]; groupKey: string }) {
  return (
    <div className="mt-3 text-xs text-muted-foreground" data-testid={`forecast-${groupKey}`}>
      <p className="font-semibold text-foreground">{label}</p>
      <div className="mt-1 flex flex-col gap-1">
        {items.map((item, index) => (
          <p key={`${groupKey}-${index}`} className="text-foreground">
            <span className="mr-2 text-muted-foreground">•</span>
            {item}
          </p>
        ))}
      </div>
    </div>
  )
}

function EventLine({ event }: { event: EventLikelihood }) {
  return (
    <p className="text-foreground">
      {event.event}
      {typeof event.chance === 'number' ? <span className="text-muted-foreground"> · {event.chance}%</span> : null}
    </p>
  )
}

function safeParseToDate(input: string) {
  const direct = parseISO(input)
  if (!Number.isNaN(direct.getTime())) {
    return direct
  }
  const fallback = parseISO(`${input}T00:00:00Z`)
  if (!Number.isNaN(fallback.getTime())) {
    return fallback
  }
  const legacy = new Date(input)
  if (!Number.isNaN(legacy.getTime())) {
    return legacy
  }
  return new Date()
}

function formatCategoryName(category: CategoryInsight['category']) {
  return category
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (char) => char.toUpperCase())
}
