import { useMemo, useState, useEffect } from 'react'
import { useAction, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import Card from '../components/ui/card'
import Button from '../components/ui/button'
import Tabs from '../components/ui/tabs'
import Explainer from '../components/patterns/Explainer'
import { useDerivedSnapshot } from '../contexts/DerivedSnapshotContext'
import { compute as computeOverview } from '../lib/overview'
import { ForecastInsights } from '../lib/zod-schemas/forecast'
import ElementHexagonChart from '../components/forecast/ElementHexagonChart'
import {
  describeNameBoost,
  ELEMENT_EMOJI_MAP,
  ELEMENT_LABEL_MAP,
  NAME_GRID_BOOST_SCALE,
} from '../components/forecast/elementBalance'
import type { Element } from '../lib/zod-schemas/derived'

const ELEMENT_DESCRIPTIONS: Record<Element, string> = {
  wood: 'Growth, creativity, and forward planning',
  fire: 'Passion, visibility, and courage to be seen',
  earth: 'Grounding, trust, and caretaking instincts',
  metal: 'Structure, discipline, and clear boundaries',
  water: 'Intuition, reflection, and adaptable flow',
}

type Timeframe = 'weekly' | 'monthly'

function labelForCategory(cat: 'health'|'wealth'|'career'|'relationships'|'personalGrowth'|string) {
  switch (cat) {
    case 'health': return 'Health'
    case 'wealth': return 'Wealth'
    case 'career': return 'Career'
    case 'relationships': return 'Relationships'
    case 'personalGrowth': return 'Personal Growth'
    default: return String(cat || '').replace(/^[a-z]/, (m) => m.toUpperCase())
  }
}

export default function ForecastPage({ navigate }: { navigate: (path: string) => void }) {
  const { snapshot } = useDerivedSnapshot()
  const [tab, setTab] = useState<Timeframe>('weekly')
  const noAuth = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('noauth') === '1'
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [insights, setInsights] = useState<null | ReturnType<typeof ForecastInsights.parse>>(null)
  const generateForecast = useAction(api.aiForecast.generate)
  const generateOverview = useAction(api.aiOverview.generate)

  // Fallback overview (rules) to show immediately
  const ruleOverview = useMemo(() => (snapshot ? computeOverview(snapshot, { tone: 'sage' }) : null), [snapshot])
  const [overview, setOverview] = useState(ruleOverview)

  // Fetch AI overview when snapshot is ready (unless noauth flag present)
  // On failure, keep ruleOverview; on success, replace.
  useEffect(() => {
    let cancelled = false
    async function run() {
      if (!snapshot || noAuth) {
        setOverview(ruleOverview)
        return
      }
      try {
        const res = await generateOverview({ derivedSnapshot: snapshot } as any)
        if (!cancelled && res && typeof res === 'object') {
          setOverview(res as any)
        }
      } catch {
        // Silent fallback to ruleOverview
        setOverview(ruleOverview)
      }
    }
    void run()
    return () => { cancelled = true }
  }, [snapshot, noAuth, generateOverview, ruleOverview])

  const periodTag = useMemo(() => {
    const d = new Date()
    if (tab === 'weekly') {
      // naive ISO week tag: YYYY-Www
      const onejan = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
      const millis = d.getTime() - onejan.getTime()
      const week = Math.ceil((millis / 86400000 + onejan.getUTCDay() + 1) / 7)
      return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
    }
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  }, [tab])

  const storedRaw = useQuery(
    api.aiForecast.getCurrent,
    !snapshot || noAuth ? 'skip' : ({ type: tab, period: periodTag } as any)
  ) as unknown
  const storedInsights = useMemo<ReturnType<typeof ForecastInsights.parse> | null | undefined>(() => {
    if (storedRaw === undefined) return undefined
    if (storedRaw === null) return null
    try {
      return ForecastInsights.parse(storedRaw)
    } catch {
      return null
    }
  }, [storedRaw])
  const displayInsights = insights ?? (storedInsights ?? null)

  const baseScores = useMemo(() => {
    if (!snapshot) {
      return { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 }
    }
    const scores = snapshot.elementScores as Record<'wood' | 'fire' | 'earth' | 'metal' | 'water', number>
    return {
      wood: scores.wood ?? 0,
      fire: scores.fire ?? 0,
      earth: scores.earth ?? 0,
      metal: scores.metal ?? 0,
      water: scores.water ?? 0,
    }
  }, [snapshot])
  const nameSupport = useMemo(() => {
    if (!snapshot?.nameAnalysis?.elementFromGrids) return undefined
    const grids = snapshot.nameAnalysis.elementFromGrids as Record<'wood' | 'fire' | 'earth' | 'metal' | 'water', number>
    return {
      wood: grids.wood ?? 0,
      fire: grids.fire ?? 0,
      earth: grids.earth ?? 0,
      metal: grids.metal ?? 0,
      water: grids.water ?? 0,
    }
  }, [snapshot])
  const boostSummaries = useMemo(() => describeNameBoost(baseScores, nameSupport), [baseScores, nameSupport])
  const totalNameLift = useMemo(
    () => boostSummaries.reduce((acc, item) => acc + Math.max(item.delta, 0), 0),
    [boostSummaries],
  )
  const hasElementData = !!snapshot && boostSummaries.length > 0

  async function fetchInsights() {
    if (!snapshot) return
    setError(null)
    setLoading(true)
    setInsights(null)
    try {
      const res = await generateForecast({ type: tab, period: periodTag, derivedSnapshot: snapshot, forceFresh: true } as any)
      const parsed = ForecastInsights.parse(res)
      setInsights(parsed)
    } catch (e: any) {
      setError(e?.message || 'Failed to fetch insights')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto p-6 flex flex-col gap-6">
      <div className="mb-2">
        <Explainer storageKey="explainer:forecast:v1">
          I have consulted the Five Elements and traced their balance within you. What you see is a mirror, not a sentence. The stars guide, but they do not bind. Remember: you hold the power to shape your path and restore harmony where imbalance lies.
        </Explainer>
      </div>

      {!snapshot ? (
        <Card>
          <Card.Body>
            <p className="mb-4">No derived snapshot yet. Please complete onboarding first.</p>
            <Button variant="secondary" onClick={() => navigate('/onboarding')}>Go to Onboarding</Button>
          </Card.Body>
        </Card>
      ) : (
        <>
          {hasElementData ? (
            <Card data-testid="element-balance-card">
              <Card.Header>
                <h2 className="text-xl">Element Balance</h2>
              </Card.Header>
              <Card.Body>
                <p className="help-sage mb-4">
                  Blue shows your BaZi element distribution. The amber overlay adds the support encoded in your Chinese name
                  (each name grid point contributes up to {NAME_GRID_BOOST_SCALE / 5} balance points). Together they reveal how your name steadies weaker elements.
                </p>
                <div className="flex flex-col gap-6 md:flex-row md:items-center">
                  <ElementHexagonChart baseScores={baseScores} nameSupport={nameSupport} size={300} />
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                    {boostSummaries.map((item) => (
                      <div key={item.element} className="card-sage p-3 flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">
                            {ELEMENT_EMOJI_MAP[item.element]} {ELEMENT_LABEL_MAP[item.element]}
                          </span>
                          <span className="badge-sage badge-sage-hollow px-2 py-1 text-xs">
                            {Math.round(item.base)} → {Math.round(item.boosted)}
                          </span>
                        </div>
                        <div className="help-sage text-sm tracking-wide">
                          {ELEMENT_DESCRIPTIONS[item.element]}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </Card.Body>
            </Card>
          ) : null}

          <Card data-testid="forecast-overview">
            <Card.Header>
              <h2 className="text-xl">Overview</h2>
            </Card.Header>
            <Card.Body>
              <p className="mb-4">{overview?.summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {overview?.cards.map((c) => (
                  <div key={c.category} className="card-sage p-4">
                    <div className="text-sm uppercase help-sage mb-1">{c.category}</div>
                    <div className="font-medium mb-1">{c.headline}</div>
                    <div className="help-sage">{c.insight}</div>
                  </div>
                ))}
              </div>
            </Card.Body>
          </Card>

          <Card>
            <Card.Header>
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-lg">Time-Based Insights</h3>
                <Tabs value={tab} onValueChange={(v) => setTab(v as Timeframe)}>
                  <Tabs.List>
                    <Tabs.Trigger value="weekly">Weekly</Tabs.Trigger>
                    <Tabs.Trigger value="monthly">Monthly</Tabs.Trigger>
                  </Tabs.List>
                </Tabs>
              </div>
            </Card.Header>
            <Card.Body>
              <div className="flex items-center gap-3 mb-4">
                {displayInsights ? null : (
                  <>
                    <Button
                      onClick={() => void fetchInsights()}
                      disabled={noAuth || loading}
                      data-testid="btn-fetch-insights"
                    >
                      {loading ? 'Loading…' : `Fetch ${tab} Insights`}
                    </Button>
                    {noAuth && <span className="help-sage text-sm">Auth disabled; server insights unavailable</span>}
                  </>
                )}
              </div>
              {error ? <div role="alert" className="help-sage" style={{ color: 'var(--color-sage-red)' }}>{error}</div> : null}
              {displayInsights ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="insights-categories">
                  {displayInsights.categories.map((cat) => (
                    <div key={cat.category} className="card-sage p-4">
                      <div className="text-sm help-sage mb-2">{labelForCategory(cat.category)}</div>

                      <div className="mb-3">
                        <div className="help-sage text-sm mb-1">overview</div>
                        <div className="font-medium" style={{ whiteSpace: 'pre-wrap' }}>{cat.summary}</div>
                      </div>

                      {cat.events && cat.events.length ? (
                        <div className="mb-3">
                          <div className="help-sage text-sm mb-1">likely events</div>
                          <ul className="list-disc pl-6">
                            {cat.events.slice(0, 3).map((e, i) => (
                              <li key={i}>{e.event} — {e.chance}%</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {cat.opportunities?.length ? (
                        <div className="mb-3">
                          <div className="help-sage text-sm mb-1">opportunity</div>
                          <ul className="list-disc pl-6">
                            {cat.opportunities.slice(0, 3).map((o, i) => (
                              <li key={i}>{o}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {cat.dos?.length ? (
                        <div className="mb-3">
                          <div className="help-sage text-sm mb-1">do</div>
                          <ul className="list-disc pl-6">
                            {cat.dos.slice(0, 3).map((d, i) => (
                              <li key={i}>{d}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {cat.risks?.length ? (
                        <div className="mb-3">
                          <div className="help-sage text-sm mb-1">Risk</div>
                          <ul className="list-disc pl-6">
                            {cat.risks.slice(0, 3).map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {cat.donts?.length ? (
                        <div>
                          <div className="help-sage text-sm mb-1">dont</div>
                          <ul className="list-disc pl-6">
                            {cat.donts.slice(0, 3).map((x, i) => (
                              <li key={i}>{x}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </Card.Body>
          </Card>
        </>
      )}
    </div>
  )
}
