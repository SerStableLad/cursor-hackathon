import { useMemo } from 'react'
import Card from '@/components/ui/card'
import Button from '@/components/ui/button'
import Badge from '@/components/ui/badge'
import type { CharacterCard, CharacterCardEntry } from '@/lib/types/characterCards'
import type { LifeArea } from '@/lib/lifeAreas'

type CharacterCardsProps = {
  cards: CharacterCard[]
  onShare?: (card: CharacterCard) => void
  shareEnabledOverride?: boolean
  overviewSummary?: string
  overviewByArea?: Partial<Record<LifeArea, { headline: string; insight: string }>>
}

const SHARE_FEATURE_ENABLED =
  typeof import.meta !== 'undefined' &&
  typeof import.meta.env !== 'undefined' &&
  import.meta.env.VITE_FEATURE_CHARACTER_CARD_SHARE === 'true'

export function CharacterCards({
  cards,
  onShare,
  shareEnabledOverride,
  overviewSummary,
  overviewByArea,
}: CharacterCardsProps) {
  const shareEnabled = shareEnabledOverride ?? SHARE_FEATURE_ENABLED
  const visibleCards = useMemo(() => cards.filter(Boolean), [cards])

  if (!visibleCards.length) return null

  return (
    <section data-testid="character-cards" className="flex flex-col gap-5">
      <Card>
        <Card.Header>
          <h2 className="text-xl">Your Character and Personality</h2>
        </Card.Header>
        <Card.Body>
          <p className="help-sage text-sm leading-relaxed">
            {overviewSummary
              ? overviewSummary
              : 'BaZi SWOT profiles distil your elemental strengths, watch points, and growth openings per life area.'}
          </p>
        </Card.Body>
      </Card>

      <div className="grid grid-cols-1 gap-4">
        {visibleCards.map((card) => (
          <Card key={card.area} data-testid="character-card" aria-label={`BaZi card for ${card.label}`}>
            <Card.Header>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="help-sage uppercase tracking-wide text-xs">{card.label}</p>
                  <h3 className="text-lg font-semibold leading-snug">{card.headline}</h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {card.sourceBadges.map((badge) => (
                    <Badge key={`${card.area}-${badge.label}`} variant="hollow">
                      {badge.label}
                    </Badge>
                  ))}
                  {shareEnabled ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Share ${card.label} card`}
                      onClick={() => onShare?.(card)}
                      disabled={!onShare}
                    >
                      Share
                    </Button>
                  ) : null}
                </div>
              </div>
            </Card.Header>
            <Card.Body className="flex flex-col gap-4">
              <p className="help-sage text-sm leading-relaxed">{card.summary}</p>

              {overviewByArea?.[card.area] ? (
                <section
                  className="flex flex-col gap-1 rounded-md border border-sage-muted p-3"
                  aria-label={`${card.label} focus overview`}
                  style={{ background: 'color-mix(in srgb, var(--sage-surface-base) 94%, white)' }}
                >
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[color:var(--sage-color-imperialGold)]">
                    Focus Guidance
                  </h4>
                  <p className="text-sm font-medium leading-snug">
                    {overviewByArea[card.area]!.headline}
                  </p>
                  <p className="help-sage text-sm leading-relaxed">
                    {overviewByArea[card.area]!.insight}
                  </p>
                </section>
              ) : null}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <CardSection title="Strengths" entries={card.strengths} />
                <CardSection title="Weaknesses" entries={card.weaknesses} />
                <CardSection title="Opportunities" entries={card.opportunities} />
                <CardSection title="Pitfalls" entries={card.pitfalls} />
              </div>
            </Card.Body>
          </Card>
        ))}
      </div>
    </section>
  )
}

type SectionProps = {
  title: string
  entries: CharacterCardEntry[]
}

function CardSection({ title, entries }: SectionProps) {
  if (!entries.length) return null
  return (
    <section
      className="flex flex-col gap-2 rounded-md border border-sage-muted p-3"
      style={{ background: 'color-mix(in srgb, var(--sage-surface-base) 92%, white)' }}
      aria-label={`${title} insights`}
    >
      <h4 className="text-xs font-semibold uppercase tracking-wide text-[color:var(--sage-color-imperialGold)]">{title}</h4>
      <ul className="space-y-2">
        {entries.map((entry) => (
          <li key={entry.id} aria-label={entry.ariaLabel ?? entry.text} className="text-sm leading-snug">
            {entry.text}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default CharacterCards
