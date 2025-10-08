import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAction, useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import Card from '../components/ui/card'
import Button from '../components/ui/button'
import Checkbox from '../components/ui/checkbox'
import { useDerivedSnapshot } from '../contexts/DerivedSnapshotContext'
import { generate as generateDaily } from '../lib/rules/daily'
import { ForecastInsights } from '../lib/zod-schemas/forecast'

type ForecastPayload = ReturnType<typeof ForecastInsights.parse>

function labelForCategory(cat: ForecastPayload['categories'][number]['category'] | string) {
  switch (cat) {
    case 'health':
      return 'Health'
    case 'wealth':
      return 'Wealth'
    case 'career':
      return 'Career'
    case 'relationships':
      return 'Relationships'
    case 'personalGrowth':
      return 'Personal Growth'
    default:
      return String(cat || '').replace(/^[a-z]/, (m) => m.toUpperCase())
  }
}

export default function DashboardPage() {
  const noAuth = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('noauth') === '1'
  const { snapshot } = useDerivedSnapshot()
  const [planId, setPlanId] = useState<string | null>(null)
  const [dateTag, setDateTag] = useState<string>('')
  const [weekTag, setWeekTag] = useState<string>('')
  const [weeklyInsightsData, setWeeklyInsightsData] = useState<ForecastPayload | null>(null)
  const [weeklyLoading, setWeeklyLoading] = useState(false)
  const [weeklyError, setWeeklyError] = useState<string | null>(null)
  const weeklyRequestKey = useRef<string | null>(null)
  const list = useQuery(api.daily.listTasks, planId ? { planId } as any : 'skip') as any[] | undefined
  const getOrCreate = useMutation(api.daily.getOrCreatePlan)
  const seed = useMutation(api.daily.seedTasks)
  const toggle = useMutation(api.daily.toggleTask)
  const reorder = useMutation(api.daily.reorderTasks)
  const generateForecast = useAction(api.aiForecast.generate)
  async function reorderNearby(idx: number, delta: number) {
    if (!list || !planId) return
    const copy = list.slice()
    const j = idx + delta
    if (j < 0 || j >= copy.length) return
    const tmp = copy[idx]
    copy[idx] = copy[j]
    copy[j] = tmp
    await reorder({ planId: planId as any, orderedItemIds: copy.map((t: any) => t._id) })
  }

  useEffect(() => {
    const today = new Date()
    const tag = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, '0')}-${String(today.getUTCDate()).padStart(2, '0')}`
    setDateTag(tag)

    const onejan = new Date(Date.UTC(today.getUTCFullYear(), 0, 1))
    const millis = today.getTime() - onejan.getTime()
    const week = Math.ceil((millis / 86400000 + onejan.getUTCDay() + 1) / 7)
    setWeekTag(`${today.getUTCFullYear()}-W${String(week).padStart(2, '0')}`)

    if (noAuth) return
    void (async () => {
      const id = await getOrCreate({ taskDate: tag })
      setPlanId(id as any)
    })()
  }, [getOrCreate, noAuth])

  const needsSeed = useMemo(() => !!planId && (list?.length ?? 0) === 0, [planId, list])

  const dailyInsightsRaw = useQuery(
    api.aiForecast.getCurrent,
    !snapshot || noAuth || !dateTag ? 'skip' : ({ type: 'daily', period: dateTag } as any),
  ) as unknown
  const dailyInsights = useMemo<ReturnType<typeof ForecastInsights.parse> | null | undefined>(() => {
    if (dailyInsightsRaw === undefined) return undefined
    if (dailyInsightsRaw === null) return null
    try {
      return ForecastInsights.parse(dailyInsightsRaw)
    } catch {
      return null
    }
  }, [dailyInsightsRaw])

  const weeklyInsightsRaw = useQuery(
    api.aiForecast.getCurrent,
    !snapshot || noAuth || !weekTag ? 'skip' : ({ type: 'weekly', period: weekTag } as any),
  ) as unknown
  const weeklyInsights = useMemo<ReturnType<typeof ForecastInsights.parse> | null | undefined>(() => {
    if (weeklyInsightsRaw === undefined) return undefined
    if (weeklyInsightsRaw === null) return null
    try {
      return ForecastInsights.parse(weeklyInsightsRaw)
    } catch {
      return null
    }
  }, [weeklyInsightsRaw])

  const fetchWeekly = useCallback(
    async (force = false) => {
      if (!snapshot || !weekTag || noAuth) return
      if (!force && weeklyRequestKey.current === weekTag) return
      weeklyRequestKey.current = weekTag
      setWeeklyLoading(true)
      try {
        const res = await generateForecast({
          type: 'weekly',
          period: weekTag,
          derivedSnapshot: snapshot,
          forceFresh: true,
        } as any)
        const parsed = ForecastInsights.parse(res)
        setWeeklyInsightsData(parsed)
        setWeeklyError(null)
      } catch (e: any) {
        setWeeklyError(e?.message || 'Failed to fetch weekly insights')
      } finally {
        setWeeklyLoading(false)
      }
    },
    [snapshot, weekTag, noAuth, generateForecast],
  )

  useEffect(() => {
    if (!snapshot || noAuth || !weekTag) return
    if (weeklyInsights === undefined) return
    if (weeklyInsights) {
      setWeeklyInsightsData(weeklyInsights)
      weeklyRequestKey.current = weekTag
      setWeeklyError(null)
      setWeeklyLoading(false)
      return
    }
    void fetchWeekly()
  }, [snapshot, noAuth, weekTag, weeklyInsights, fetchWeekly])

  const handleRefreshWeekly = useCallback(() => {
    void fetchWeekly(true)
  }, [fetchWeekly])

  const activeDailyInsights = useMemo<ForecastPayload | null>(() => {
    return dailyInsights ?? null
  }, [dailyInsights])

  const weeklyBiteHighlights = useMemo(() => {
    if (!weeklyInsightsData) return []
    return weeklyInsightsData.categories
      .map((cat) => {
        const label = labelForCategory(cat.category)
        const summary = (cat.summary ?? '').trim()
        const sentence = summary
          .split(/(?<=[.!?])\s+/)
          .find((part) => part.trim().length > 0)?.trim()
        const filteredEvents = (cat.events ?? []).filter((event) => event.chance >= 50)
        const eventLine = filteredEvents.length > 0 ? filteredEvents[0].event.trim() : null
        let statement = sentence || summary
        if (eventLine) {
          const normalizedEvent = eventLine.replace(/^[A-Z]/, (ch) => ch.toLowerCase())
          const connector = statement ? ' Expect ' : ''
          statement = `${statement}${connector}${statement ? normalizedEvent : eventLine}`.trim()
        }
        if (!statement) return null
        const trimmed = statement.length > 220 ? `${statement.slice(0, 217)}…` : statement
        return { label, statement: trimmed }
      })
      .filter((item): item is { label: string; statement: string } => Boolean(item?.statement))
      .slice(0, 3)
  }, [weeklyInsightsData])

  const dailyHighlights = useMemo(() => {
    if (weeklyBiteHighlights.length > 0) return weeklyBiteHighlights
    if (!activeDailyInsights) return []
    return activeDailyInsights.categories
      .map((cat) => {
        const label = labelForCategory(cat.category)
        const summary = (cat.summary ?? '').trim()
        const primary = cat.dos?.[0] ?? cat.opportunities?.[0]
        const action = primary ? primary.replace(/[。\.]+$/, '') : ''
        const sentence = summary
          .split(/(?<=[.!?])\s+/)
          .find((part) => part.trim().length > 0)?.trim()
        const statement = sentence || action || summary
        if (!statement) return null
        const trimmed = statement.length > 220 ? `${statement.slice(0, 217)}…` : statement
        return { label, statement: trimmed }
      })
      .filter((item): item is { label: string; statement: string } => Boolean(item?.statement))
      .slice(0, 3)
  }, [weeklyBiteHighlights, activeDailyInsights])

  async function seedIfNeeded() {
    if (!snapshot || !planId || !dateTag) return
    const out = generateDaily({
      derivedSnapshot: snapshot as any,
      weekTag: dateTag,
      dailyInsights: activeDailyInsights ?? undefined,
      dailyBites: dailyHighlights.length > 0 ? dailyHighlights : undefined,
    })
    await seed({ planId: planId as any, taskDate: dateTag, tasks: out.tasks as any })
  }

  return (
    <div className="max-w-3xl mx-auto p-6 flex flex-col gap-6">
      <Card>
        <Card.Header>
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl">This Week's Flow</h2>
            {!noAuth && snapshot ? (
              <Button variant="ghost" size="sm" onClick={() => handleRefreshWeekly()} disabled={weeklyLoading}>
                {weeklyLoading ? 'Refreshing...' : 'Refresh'}
              </Button>
            ) : null}
          </div>
        </Card.Header>
        <Card.Body>
          {noAuth ? (
            <div className="help-sage text-sm">Auth disabled; cannot load weekly insights.</div>
          ) : !snapshot ? (
            <div className="help-sage text-sm">Complete onboarding to unlock weekly guidance.</div>
          ) : weeklyLoading && !weeklyInsightsData ? (
            <div className="help-sage text-sm">Loading this week's flow...</div>
          ) : weeklyError ? (
            <div role="alert" className="help-sage" style={{ color: 'var(--color-sage-red)' }}>
              {weeklyError}
            </div>
          ) : weeklyInsightsData ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="weekly-insights">
              {weeklyInsightsData.categories.map((cat) => {
                const filteredEvents = (cat.events ?? []).filter((e) => e.chance >= 60)
                return (
                  <div key={cat.category} className="card-sage p-4">
                    <div className="text-sm help-sage mb-2">{labelForCategory(cat.category)}</div>

                    <div className="mb-3">
                      <div className="help-sage text-sm mb-1">overview</div>
                      <div className="font-medium" style={{ whiteSpace: 'pre-wrap' }}>{cat.summary}</div>
                    </div>

                    {cat.risks?.length ? (
                      <div className="mb-3">
                        <div className="help-sage text-sm mb-1">things to be aware of</div>
                        <div className="font-medium" style={{ whiteSpace: 'pre-wrap' }}>{cat.risks[0]}</div>
                      </div>
                    ) : null}

                    {filteredEvents.length ? (
                      <div>
                        <div className="help-sage text-sm mb-1">likely events (&ge;60%)</div>
                        <ul className="list-disc pl-6">
                          {filteredEvents.slice(0, 3).map((e, i) => (
                            <li key={i}>{e.event} — {e.chance}%</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="help-sage text-sm">Weekly insights will appear shortly.</div>
          )}
        </Card.Body>
      </Card>

      <Card>
        <Card.Header>
          <div className="flex items-center justify-between">
            <h2 className="text-xl">Today’s Flow</h2>
            {!noAuth && planId && needsSeed ? (
              <Button onClick={() => void seedIfNeeded()} data-testid="btn-seed-tasks">Generate Tasks</Button>
            ) : null}
          </div>
        </Card.Header>
        <Card.Body>
          {noAuth ? (
            <div className="help-sage">Auth disabled; cannot load tasks.</div>
          ) : !planId ? (
            <div>Loading…</div>
          ) : (
            <>
              {dailyHighlights.length > 0 ? (
                <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="help-sage text-xs uppercase tracking-wide mb-2">Bite-size forecast</div>
                  <p className="help-sage text-sm mb-3">
                    Each note distills today’s bite-size forecast into the element we are balancing. Your tasks below turn these themes into concrete actions that shape that element in your space and routine.
                  </p>
                  <ul className="flex flex-col gap-2">
                    {dailyHighlights.map((item) => (
                      <li key={item.label} className="flex flex-col gap-1">
                        <span className="font-medium">{item.label}</span>
                        <span className="help-sage text-sm" style={{ whiteSpace: 'pre-wrap' }}>{item.statement}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <ul className="flex flex-col gap-3" data-testid="daily-list">
                {(list ?? []).map((t: any, idx: number) => (
                  <li key={t._id} className="flex items-start gap-3">
                    <Checkbox checked={!!t.done} onChange={() => void toggle({ itemId: t._id, field: 'done' })} />
                    <div className="flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="font-medium">{t.text}</span>
                        <span className="help-sage text-sm">({t.minutes}m {t.elementEmoji})</span>
                      </div>
                      {t.benefit ? (
                        <div className="help-sage text-sm mt-1">{t.benefit}</div>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        disabled={idx === 0}
                        onClick={() => void reorderNearby(idx, -1)}
                        aria-label="Move up"
                      >↑</Button>
                      <Button
                        variant="ghost"
                        disabled={idx === (list?.length ?? 1) - 1}
                        onClick={() => void reorderNearby(idx, +1)}
                        aria-label="Move down"
                      >↓</Button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card.Body>
      </Card>
    </div>
  )
}

//
