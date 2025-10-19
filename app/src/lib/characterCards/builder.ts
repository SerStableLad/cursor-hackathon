import { STEM_TO_ELEMENT } from '@/lib/bazi-engine/data/stems'
import type { DerivedSnapshot, Element } from '@/lib/zod-schemas/derived'
import { LIFE_AREAS, formatElementName, lifeAreaLabel, lifeAreaPrimaryElements } from '@/lib/lifeAreas'
import type { CharacterCard, CharacterCardEntry } from '@/lib/types/characterCards'

const ELEMENT_TRAITS: Record<Element, {
  strengths: string
  weakness: string
  pitfall: string
  nourish: string
}> = {
  wood: {
    strengths: 'growth instincts and patient planning',
    weakness: 'momentum can stall or scatter when routines slip',
    pitfall: 'saying yes to everything until you splinter your focus',
    nourish: 'time outdoors, gentle stretching, and intentional planning check-ins',
  },
  fire: {
    strengths: 'warm visibility and courageous expression',
    weakness: 'decisions can run hot when rest is missing',
    pitfall: 'leaping before support is ready and burning through your reserves',
    nourish: 'celebrating wins aloud, soft lighting, and sharing your progress with trusted allies',
  },
  earth: {
    strengths: 'steady follow-through and calm caretaking',
    weakness: 'worry or stagnation creeps in when boundaries blur',
    pitfall: 'absorbing everyone else’s needs until you feel stuck',
    nourish: 'grounding routines, nourishing meals, and tending to tidy, welcoming spaces',
  },
  metal: {
    strengths: 'clear structure and principled decisions',
    weakness: 'rigidity or sharp self-critique can surface when balance slips',
    pitfall: 'polishing details so much that the joy drains away',
    nourish: 'breathwork, decluttering rituals, and seasonal reflections that reset your focus',
  },
  water: {
    strengths: 'intuition, deep listening, and adaptive pacing',
    weakness: 'direction can drift when reliable containers are missing',
    pitfall: 'withdrawing so far inward that support cannot reach you',
    nourish: 'rest, reflective journaling, and unhurried conversations that keep you connected',
  },
}

const FED_BY: Record<Element, Element> = {
  wood: 'water',
  fire: 'wood',
  earth: 'fire',
  metal: 'earth',
  water: 'metal',
}

const CONTROLLED_BY: Record<Element, Element> = {
  wood: 'metal',
  fire: 'water',
  earth: 'wood',
  metal: 'fire',
  water: 'earth',
}

export function buildCharacterCards(snapshot: DerivedSnapshot): CharacterCard[] {
  const dominant = new Set<Element>(snapshot.imbalanceSummary?.dominant ?? [])
  const lacking = new Set<Element>(snapshot.imbalanceSummary?.lacking ?? [])
  const scores = snapshot.elementScores
  const dayMasterElement = STEM_TO_ELEMENT[snapshot.dayMaster]

  return LIFE_AREAS.map((area) => {
    const label = lifeAreaLabel(area)
    const labelLower = label.toLowerCase()
    const focusElements = lifeAreaPrimaryElements(area)
    const strengthElement = pickStrengthElement(focusElements, dominant, scores, dayMasterElement)
    const weaknessElement = pickWeaknessElement(focusElements, lacking, scores)
    const nourisher = FED_BY[weaknessElement]
    const moderator = CONTROLLED_BY[strengthElement]

    const summary = joinSentences([
      sentence(
        `${formatElementName(strengthElement)} energy is abundant here, anchoring your ${labelLower}.`,
      ),
      sentence(
        `${formatElementName(weaknessElement)} still needs gentle attention so this area stays balanced.`,
      ),
      createNameSupportSentence(snapshot, weaknessElement),
    ])

    const strengths = [
      makeEntry(
        `${area}-strength-1`,
        `Strong ${formatElementName(strengthElement)} qi gives your ${labelLower} ${ELEMENT_TRAITS[strengthElement].strengths}.`,
      ),
    ]

    const weaknesses = [
      makeEntry(
        `${area}-weakness-1`,
        `When ${formatElementName(weaknessElement).toLowerCase()} dips, your ${labelLower} can experience ${ELEMENT_TRAITS[weaknessElement].weakness}; keep one simple habit to steady it.`,
      ),
    ]

    const opportunities = [
      makeEntry(
        `${area}-opportunity-1`,
        `Invite more ${formatElementName(nourisher).toLowerCase()} rituals—${ELEMENT_TRAITS[nourisher].nourish}—to feed ${formatElementName(weaknessElement).toLowerCase()} energy in your ${labelLower}.`,
      ),
    ]

    const pitfalls = [
      makeEntry(
        `${area}-pitfall-1`,
        `${formatElementName(strengthElement)} runs bright here, so watch for ${ELEMENT_TRAITS[strengthElement].pitfall}. Use ${formatElementName(moderator).toLowerCase()} practices—${ELEMENT_TRAITS[moderator].nourish}—to stay in flow.`,
      ),
    ]

    return {
      area,
      label,
      headline: `${formatElementName(strengthElement)} steadies your ${labelLower}`,
      summary,
      strengths,
      weaknesses,
      opportunities,
      pitfalls,
      sourceBadges: [{ label: 'BaZi profile', source: 'bazi' }],
    }
  })
}

function pickStrengthElement(
  focusElements: readonly Element[],
  dominant: Set<Element>,
  scores: DerivedSnapshot['elementScores'],
  fallback: Element,
): Element {
  for (const element of focusElements) {
    if (dominant.has(element)) return element
  }
  const sorted = [...focusElements].sort((a, b) => scores[b] - scores[a])
  return sorted[0] ?? fallback
}

function pickWeaknessElement(
  focusElements: readonly Element[],
  lacking: Set<Element>,
  scores: DerivedSnapshot['elementScores'],
): Element {
  for (const element of focusElements) {
    if (lacking.has(element)) return element
  }
  const lackingArray = Array.from(lacking)
  if (lackingArray.length > 0) return lackingArray[0]!
  const sorted = [...focusElements].sort((a, b) => scores[a] - scores[b])
  return sorted[0] ?? focusElements[0] ?? 'earth'
}

function createNameSupportSentence(snapshot: DerivedSnapshot, element: Element): string | null {
  const support = snapshot.nameAnalysis?.elementFromGrids?.[element]
  if (!support || support < 2) return null
  return `${support} of your name-grid points also reinforce ${formatElementName(element)} so this stays sustainable.`
}

function makeEntry(id: string, raw: string): CharacterCardEntry {
  const text = normalizeCopy(raw)
  return {
    id,
    text,
    source: 'bazi',
    ariaLabel: text.replace(/—/g, ' — '),
  }
}

function sentence(value: string | null | undefined): string | null {
  if (!value) return null
  const normalized = normalizeCopy(value)
  return normalized.length > 0 ? normalized : null
}

function joinSentences(parts: Array<string | null>): string {
  return parts.filter((part): part is string => Boolean(part)).join(' ')
}

function normalizeCopy(value: string): string {
  const collapsed = value.replace(/\s+/g, ' ').trim()
  if (!collapsed) return ''
  const capitalized = collapsed.replace(/^[a-z]/, (ch) => ch.toUpperCase())
  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`
}

