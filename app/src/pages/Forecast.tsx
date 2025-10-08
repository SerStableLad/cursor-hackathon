import { useMemo, useState, useEffect } from 'react'
import { useAction } from 'convex/react'
import { api } from '../../convex/_generated/api'
import Card from '../components/ui/card'
import Button from '../components/ui/button'
import Explainer from '../components/patterns/Explainer'
import { useDerivedSnapshot } from '../contexts/DerivedSnapshotContext'
import { compute as computeOverview } from '../lib/overview'
import ElementHexagonChart from '../components/forecast/ElementHexagonChart'
import { describeNameBoost, NAME_GRID_BOOST_SCALE } from '../components/forecast/elementBalance'
export default function ForecastPage({ navigate }: { navigate: (path: string) => void }) {
  const { snapshot } = useDerivedSnapshot()
  const noAuth = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('noauth') === '1'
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
  const hasElementData = !!snapshot && boostSummaries.length > 0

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
                <div className="flex flex-col items-center">
                  <ElementHexagonChart baseScores={baseScores} nameSupport={nameSupport} size={300} />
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

        </>
      )}
    </div>
  )
}
