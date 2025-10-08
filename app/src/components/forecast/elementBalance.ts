import type { Element } from '../../lib/zod-schemas/derived'

export const ELEMENTS: ReadonlyArray<Element> = ['wood', 'fire', 'earth', 'metal', 'water']

export const ELEMENT_LABEL_MAP: Record<Element, string> = {
  wood: 'Wood',
  fire: 'Fire',
  earth: 'Earth',
  metal: 'Metal',
  water: 'Water',
}

export const ELEMENT_EMOJI_MAP: Record<Element, string> = {
  wood: '🪵',
  fire: '🔥',
  earth: '🌍',
  metal: '⚙️',
  water: '🌊',
}

export const ELEMENT_DESCRIPTIONS: Record<Element, string> = {
  wood: 'Growth, creativity, and forward planning',
  fire: 'Passion, visibility, and courage to be seen',
  earth: 'Grounding, trust, and caretaking instincts',
  metal: 'Structure, discipline, and clear boundaries',
  water: 'Intuition, reflection, and adaptable flow',
}

export const NAME_GRID_BOOST_SCALE = 20

export type Scores = Partial<Record<Element, number | undefined>>

export function clampScore(value: number, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value))
}

export function normalizeElementScores(scores: Scores | undefined): Record<Element, number> {
  const result: Record<Element, number> = {
    wood: 0,
    fire: 0,
    earth: 0,
    metal: 0,
    water: 0,
  }

  for (const el of ELEMENTS) {
    const raw = scores?.[el]
    result[el] = clampScore(typeof raw === 'number' ? raw : 0)
  }

  return result
}

export function computeNameBoostedScores(base: Scores | undefined, nameSupport: Scores | undefined) {
  const baseNormalized = normalizeElementScores(base)
  const boosted: Record<Element, number> = { ...baseNormalized }

  for (const el of ELEMENTS) {
    const supportCandidate = nameSupport?.[el]
    const support = clampScore(
      (typeof supportCandidate === 'number' ? supportCandidate : 0) * (NAME_GRID_BOOST_SCALE / 5),
      0,
      NAME_GRID_BOOST_SCALE,
    )
    boosted[el] = clampScore(baseNormalized[el] + support)
  }

  return boosted
}

export function describeNameBoost(base: Scores | undefined, nameSupport: Scores | undefined) {
  const baseNormalized = normalizeElementScores(base)
  const boosts: Array<{ element: Element; base: number; boosted: number; delta: number }> = []

  for (const el of ELEMENTS) {
    const supportCandidate = nameSupport?.[el]
    const support = clampScore(
      (typeof supportCandidate === 'number' ? supportCandidate : 0) * (NAME_GRID_BOOST_SCALE / 5),
      0,
      NAME_GRID_BOOST_SCALE,
    )
    const enhanced = clampScore(baseNormalized[el] + support)
    boosts.push({
      element: el,
      base: baseNormalized[el],
      boosted: enhanced,
      delta: Math.round(enhanced - baseNormalized[el]),
    })
  }

  return boosts
}
