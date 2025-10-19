import { useCallback, useMemo } from 'react'
import Card from '@/components/ui/card'
import Button from '@/components/ui/button'
import Explainer from '@/components/patterns/Explainer'
import ElementHexagonChart from '@/components/forecast/ElementHexagonChart'
import CharacterCards from '@/components/characterCards'
import type { CharacterCard } from '@/components/characterCards/CharacterCards'
import { buildCharacterCards } from '@/lib/characterCards/builder'
import { isLifeArea, type LifeArea } from '@/lib/lifeAreas'
import { useDerivedSnapshot } from '@/contexts/DerivedSnapshotContext'
import { useNoAuth } from '@/lib/noauth'
import { pushPath } from '@/lib/navigation'
import { useOverview } from '@/hooks/useOverview'
import type { OverviewResult } from '@/lib/types/overview'

type CharacterPageProps = {
  navigate?: (path: string) => void
}

type OverviewMap = Partial<Record<LifeArea, { headline: string; insight: string }>>

async function shareCharacterCard(card: CharacterCard) {
  const lines: string[] = [
    `Sage Character Card — ${card.label}`,
    card.headline,
    card.summary,
    '',
    `Strengths: ${card.strengths.map((entry) => entry.text).join('; ')}`,
    `Opportunities: ${card.opportunities.map((entry) => entry.text).join('; ')}`,
    `Watch outs: ${card.pitfalls.map((entry) => entry.text).join('; ')}`,
  ]
  const text = lines.join('\n')

  if (typeof navigator !== 'undefined') {
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: `Sage — ${card.label}`,
          text,
        })
        return
      }
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text)
        if (typeof window !== 'undefined') {
          window.alert('Character card copied to clipboard.')
        }
        return
      }
    } catch (error) {
      console.warn('[character.share] Failed to share card', error)
    }
  }
  console.info('[character.share] Unable to share automatically; content:', text)
}

function mapOverviewByArea(overview: OverviewResult | null | undefined): OverviewMap {
  if (!overview || !Array.isArray(overview.cards)) return {}
  return overview.cards.reduce<OverviewMap>((acc, card) => {
    if (isLifeArea(card.category)) {
      acc[card.category] = {
        headline: card.headline,
        insight: card.insight,
      }
    }
    return acc
  }, {})
}

export default function CharacterPage({ navigate }: CharacterPageProps) {
  const { snapshot } = useDerivedSnapshot()
  const derived = snapshot?.bazi ?? null
  const noAuth = useNoAuth()
  const { overview, loading: overviewLoading, error: overviewError } = useOverview(derived ?? null, noAuth)

  const cards = useMemo(() => (derived ? buildCharacterCards(derived) : []), [derived])
  const overviewByArea = useMemo(() => mapOverviewByArea(overview), [overview])

  const handleShare = useCallback((card: CharacterCard) => {
    void shareCharacterCard(card)
  }, [])

  const navigateTo = useCallback(
    (href: string) => {
      if (navigate) {
        navigate(href)
        return
      }
      const succeeded = pushPath(href, { state: {} })
      if (!succeeded && typeof window !== 'undefined') {
        window.location.href = href
      }
    },
    [navigate],
  )

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
      <Explainer storageKey="explainer:character:v1">
        Your BaZi blueprint is steady—it captures the qualities you carry into every season. These cards surface the core
        strengths, watch points, and opportunities each life area draws from that blueprint.
      </Explainer>

      {!derived ? (
        <Card>
          <Card.Body className="flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-semibold">Character profile locked</h2>
              <p className="help-sage text-sm">
                Complete onboarding with your birth details so Sage can craft your BaZi personality profile.
              </p>
            </div>
            <div>
              <Button variant="secondary" onClick={() => navigateTo('/onboarding')}>
                Go to Onboarding
              </Button>
            </div>
          </Card.Body>
        </Card>
      ) : (
        <>
          <Card data-testid="element-balance-card">
            <Card.Header>
              <h2 className="text-xl">Element Balance</h2>
            </Card.Header>
            <Card.Body className="flex flex-col gap-6">
              <ElementHexagonChart
                baseScores={derived.elementScores as any}
                nameSupport={derived.nameAnalysis?.elementFromGrids as any}
              />

              {overviewError ? (
                <p className="help-sage text-xs text-red-600">
                  Unable to load focus overview right now. You can refresh later to try again.
                </p>
              ) : overviewLoading ? (
                <p className="help-sage text-xs text-muted-foreground">Refreshing focus guidance…</p>
              ) : null}
            </Card.Body>
          </Card>

          <CharacterCards
            cards={cards}
            onShare={handleShare}
            overviewSummary={overview?.summary}
            overviewByArea={overviewByArea}
          />
        </>
      )}
    </div>
  )
}
