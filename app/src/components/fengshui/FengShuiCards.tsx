import type { ReactNode } from 'react'
import MetadataChip from './MetadataChip'
import {
  FENG_SHUI_AREA_IMAGES,
  FENG_SHUI_ELEMENT_LABELS,
  type CompassDirection,
  type FengShuiAreaId,
  type FengShuiElementEmoji,
} from '../../lib/fengshui/constants'
import type { Recommendation as FengShuiRecommendation } from '../../lib/zod-schemas/fengshui'

export const DIRECTION_LABELS: Record<CompassDirection, string> = {
  north: 'North',
  northEast: 'North-East',
  east: 'East',
  southEast: 'South-East',
  south: 'South',
  southWest: 'South-West',
  west: 'West',
  northWest: 'North-West',
  center: 'Center',
  unknown: 'Compass Pending',
}

export type FengShuiCardRecommendation = FengShuiRecommendation & {
  element?: FengShuiElementEmoji | string | null
}

export type FengShuiAreaGroup = {
  area: FengShuiAreaId
  label: string
  direction: CompassDirection
  captured?: boolean
  isShared?: boolean
  recommendations: FengShuiCardRecommendation[]
}

type FengShuiCardsProps = {
  groups: FengShuiAreaGroup[]
  flippedAreas: Partial<Record<FengShuiAreaId, boolean>>
  onToggle(area: FengShuiAreaId): void
  onOpenPromptBuilder: () => void
  sharedBadgeRenderer?: (options: { area: FengShuiAreaId }) => ReactNode
}

function normalizeElement(
  raw: FengShuiCardRecommendation['element'],
): { emoji?: FengShuiElementEmoji; label?: string } {
  if (!raw || typeof raw !== 'string') {
    return { emoji: undefined, label: undefined }
  }
  if (raw in FENG_SHUI_ELEMENT_LABELS) {
    const emoji = raw as FengShuiElementEmoji
    return { emoji, label: FENG_SHUI_ELEMENT_LABELS[emoji] }
  }
  return { emoji: undefined, label: raw }
}

export default function FengShuiCards({
  groups,
  flippedAreas,
  onToggle,
  onOpenPromptBuilder,
  sharedBadgeRenderer,
}: FengShuiCardsProps) {
  const capturedGroups = groups.filter((group) => group.captured !== false)
  const uniqueCapturedGroups: FengShuiAreaGroup[] = []
  const seenAreas = new Set<FengShuiAreaId>()
  for (const group of capturedGroups) {
    if (seenAreas.has(group.area)) continue
    seenAreas.add(group.area)
    uniqueCapturedGroups.push(group)
  }
  const hasAnyRecommendations = uniqueCapturedGroups.some((group) => group.recommendations.length > 0)

  if (!hasAnyRecommendations) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-labelledby="fengshui-empty-state-heading"
        className="rounded-2xl border border-slate-200 bg-white/80 p-6 text-slate-700"
      >
        <h3 id="fengshui-empty-state-heading" className="text-lg font-medium text-slate-900">
          No Feng Shui guidance yet
        </h3>
        <p className="mt-2 text-sm">
          Generate guidance to see Sage's room-by-room recommendations. The latest insights will be saved here for quick access.
        </p>
        <button
          type="button"
          onClick={onOpenPromptBuilder}
          className="mt-4 inline-flex items-center justify-center rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-500"
        >
          Open Guided Prompt Builder
        </button>
      </div>
    )
  }

  return (
    <section className="grid gap-6 md:grid-cols-2" data-testid="fengshui-recos">
      {uniqueCapturedGroups.map((group) => {
        const { area, label, direction, recommendations, isShared } = group
        const isFlipped = !!flippedAreas[area]
        const directionLabel = DIRECTION_LABELS[direction]
        const sorted = recommendations
          .slice()
          .sort((a, b) => a.priority - b.priority)

        return (
          <article key={area} className="[perspective:1200px]">
            <button
              type="button"
              onClick={() => onToggle(area)}
              className="relative block w-full h-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-400"
              aria-expanded={isFlipped}
              aria-label={`${isFlipped ? 'Hide' : 'Show'} recommendations for ${label}`}
            >
              <div className="relative h-full w-full overflow-hidden rounded-2xl shadow-lg">
                <div
                  className={`absolute inset-0 flex h-full flex-col justify-end p-6 text-left text-white transition-opacity duration-300 ${isFlipped ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                  aria-hidden={isFlipped}
                  style={{
                    backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.45) 75%), url(${FENG_SHUI_AREA_IMAGES[area]})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                >
                  <div className="text-sm uppercase tracking-wide opacity-80">{label}</div>
                  <h3 className="text-2xl font-semibold">Tap to Reveal</h3>
                </div>
                <div
                  className={`absolute inset-0 flex h-full w-full flex-col gap-4 bg-[color:var(--sage-color-agedParchment)] p-6 text-left transition-opacity duration-300 ${isFlipped ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                  aria-hidden={!isFlipped}
                >
                  <header className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm uppercase tracking-wide text-slate-500">{label}</span>
                      <MetadataChip label="Direction" value={directionLabel} testId={`area-${area}-direction`} />
                    </div>
                    {isShared
                      ? sharedBadgeRenderer?.({ area }) ?? (
                          <MetadataChip label="Shared focus" tone="accent" testId={`area-${area}-shared`} />
                        )
                      : null}
                  </header>
                  {sorted.length > 0 ? (
                    <ol className="flex flex-1 flex-col gap-3 overflow-auto text-sm text-slate-700">
                      {sorted.map((item) => {
                        const { emoji, label: elementLabel } = normalizeElement(item.element)
                        return (
                          <li key={`${item.area}-${item.priority}`} className="rounded-lg border border-slate-200 bg-white/60 p-3">
                            <div className="flex flex-col gap-2">
                              <div className="font-medium text-slate-900">{item.action}</div>
                              <div className="flex flex-wrap gap-2">
                                <MetadataChip
                                  label="Priority"
                                  value={String(item.priority)}
                                  testId={`reco-${item.area}-${item.priority}-priority`}
                                />
                                {emoji || elementLabel ? (
                                  <MetadataChip
                                    label="Element"
                                    value={elementLabel}
                                    icon={emoji}
                                    testId={`reco-${item.area}-${item.priority}-element`}
                                  />
                                ) : null}
                              </div>
                              <div className="text-slate-600">{item.rationale}</div>
                            </div>
                          </li>
                        )
                      })}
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
  )
}
