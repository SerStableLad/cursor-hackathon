import { useEffect, useMemo, useState } from 'react'
import { useAction, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import Card from '../components/ui/card'
import Button from '../components/ui/button'
import Explainer from '../components/patterns/Explainer'
import { useDerivedSnapshot } from '../contexts/DerivedSnapshotContext'
import { FengShuiInsights, Recommendation as FengShuiRecommendation } from '../lib/zod-schemas/fengshui'

const ROOMS = ['bedroom', 'entrance', 'study', 'living', 'workstation'] as const

type AreaGroup = { area: (typeof ROOMS)[number]; items: FengShuiRecommendation[] }

const AREA_LABELS: Record<(typeof ROOMS)[number], string> = {
  bedroom: 'Bedroom',
  entrance: 'Entrance',
  study: 'Study',
  living: 'Living Room',
  workstation: 'Workstation',
}

const AREA_IMAGES: Record<(typeof ROOMS)[number], string> = {
  bedroom: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80',
  entrance: 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=800&q=80',
  study: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=800&q=80',
  living: 'https://images.unsplash.com/photo-1505691723518-36a5ac3be353?auto=format&fit=crop&w=800&q=80',
  workstation: 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=800&q=80',
}

export default function FengShuiPage() {
  const { snapshot } = useDerivedSnapshot()
  const noAuth = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('noauth') === '1'
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recos, setRecos] = useState<ReturnType<typeof FengShuiInsights.parse> | null>(null)
  const [flipped, setFlipped] = useState<Record<string, boolean>>({})
  const generate = useAction(api.aiFengShui.generate)
  const latest = useQuery(api.fengshui.listLatest, noAuth ? 'skip' : { limit: 1 }) as any[] | undefined

  useEffect(() => {
    if (latest && latest[0]?.recos) {
      try {
        const parsed = FengShuiInsights.parse({ recos: latest[0].recos })
        setRecos(parsed)
        setFlipped({})
      } catch {
        // ignore invalid stored data
      }
    }
  }, [latest])

  async function run() {
    if (!snapshot) return
    setLoading(true)
    setError(null)
    setRecos(null)
    setFlipped({})
    try {
      const res = await generate({ areas: ROOMS as any, derivedSnapshot: snapshot } as any)
      const parsed = FengShuiInsights.parse(res)
      setRecos(parsed)
    } catch (e: any) {
      setError(e?.message || 'Failed to generate recommendations')
    } finally {
      setLoading(false)
    }
  }

  const groupedByArea = useMemo<AreaGroup[]>(() => {
    const map = new Map<(typeof ROOMS)[number], FengShuiRecommendation[]>()
    for (const room of ROOMS) {
      map.set(room, [])
    }
    if (recos) {
      for (const item of recos.recos) {
        const area = item.area
        const arr = map.get(area)
        if (arr) arr.push(item)
      }
    }
    return ROOMS.map((area) => ({
      area,
      items: (map.get(area) ?? []).slice().sort((a, b) => a.priority - b.priority),
    }))
  }, [recos])

  const toggleFlip = (area: string) => {
    setFlipped((prev) => ({ ...prev, [area]: !prev[area] }))
  }

  return (
    <div className="max-w-4xl mx-auto p-6 flex flex-col gap-6">
      <Explainer storageKey="explainer:fengshui:v1">
        The world around you is an echo of the world within. By arranging your spaces with care, you invite balance to dwell beside you.
      </Explainer>
      <Card>
        <Card.Body className="flex flex-col gap-3">
          <h2 className="text-xl font-medium">Flow & Balance</h2>
          <p className="help-sage text-sm">
            Recommendations refresh for all key areas at once. Tap a card to reveal Sage’s guidance for that room.
          </p>
          <div className="flex items-center gap-3">
            <Button onClick={() => void run()} disabled={noAuth || loading || !snapshot} data-testid="btn-generate-fengshui">
              {loading ? 'Generating…' : recos ? 'Regenerate Guidance' : 'Generate Guidance'}
            </Button>
            {noAuth && <span className="help-sage text-sm">Auth disabled; server insights unavailable</span>}
          </div>
          {error ? <div role="alert" className="help-sage" style={{ color: 'var(--color-sage-red)' }}>{error}</div> : null}
        </Card.Body>
      </Card>

      {groupedByArea.length > 0 ? (
        <section className="grid gap-6 md:grid-cols-2" data-testid="fengshui-recos">
          {groupedByArea.map(({ area, items }) => {
            const isFlipped = !!flipped[area]
            return (
              <article key={area} className="[perspective:1200px]">
                <button
                  type="button"
                  onClick={() => toggleFlip(area)}
                  className="relative block w-full h-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-400"
                  aria-expanded={isFlipped}
                  aria-label={`${isFlipped ? 'Hide' : 'Show'} recommendations for ${AREA_LABELS[area]}`}
                >
                  <div className="relative h-full w-full overflow-hidden rounded-2xl shadow-lg">
                    <div
                      className={`absolute inset-0 flex h-full flex-col justify-end p-6 text-left text-white transition-opacity duration-300 ${isFlipped ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                      aria-hidden={isFlipped}
                      style={{
                        backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.45) 75%), url(${AREA_IMAGES[area]})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }}
                    >
                      <div className="text-sm uppercase tracking-wide opacity-80">{AREA_LABELS[area]}</div>
                      <h3 className="text-2xl font-semibold">Tap to Reveal</h3>
                    </div>
                    <div
                      className={`absolute inset-0 flex h-full w-full flex-col gap-4 bg-[color:var(--sage-color-agedParchment)] p-6 text-left transition-opacity duration-300 ${isFlipped ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                      aria-hidden={!isFlipped}
                    >
                      <header>
                        <div className="text-sm uppercase tracking-wide text-slate-500">{AREA_LABELS[area]}</div>
                      </header>
                      {items.length > 0 ? (
                        <ol className="flex flex-1 flex-col gap-3 overflow-auto text-sm text-slate-700">
                          {items.map((item) => (
                            <li key={`${item.area}-${item.priority}`} className="rounded-lg border border-slate-200 bg-white/60 p-3">
                              <div className="font-medium text-slate-900">{item.action}</div>
                              <div className="mt-1 text-slate-600">{item.rationale}</div>
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p className="flex-1 text-sm text-slate-600">No specific guidance saved for this area yet.</p>
                      )}
                    </div>
                  </div>
                </button>
              </article>
            )
          })}
        </section>
      ) : (
        <Card>
          <Card.Body>
            <p className="help-sage text-sm">Generate guidance to see room-by-room recommendations here.</p>
          </Card.Body>
        </Card>
      )}

      <div className="help-sage text-xs text-center">Safety: Guidance is general and not medical, financial, or psychological advice.</div>
    </div>
  )
}
