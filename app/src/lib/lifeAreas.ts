import type { Element } from './zod-schemas/derived'
import type { ElementEmoji } from './types/elementEmoji'

export const LIFE_AREAS = ['health', 'wealth', 'career', 'relationships', 'personalGrowth'] as const

export type LifeArea = typeof LIFE_AREAS[number]

const LIFE_AREA_LABELS: Record<LifeArea, string> = {
  health: 'Health',
  wealth: 'Wealth',
  career: 'Career',
  relationships: 'Relationships',
  personalGrowth: 'Personal Growth',
}

const LIFE_AREA_EMOJI: Record<LifeArea, ElementEmoji> = {
  health: '🌊',
  wealth: '🌍',
  career: '🔥',
  relationships: '🪵',
  personalGrowth: '🌬️',
}

const LIFE_AREA_PRIMARY_ELEMENTS: Record<LifeArea, readonly Element[]> = {
  health: ['wood', 'water'],
  wealth: ['earth', 'metal'],
  career: ['fire', 'wood'],
  relationships: ['wood', 'water'],
  personalGrowth: ['fire', 'water'],
}

export function isLifeArea(value: unknown): value is LifeArea {
  return typeof value === 'string' && LIFE_AREAS.includes(value as LifeArea)
}

export function lifeAreaLabel(area: LifeArea): string {
  return LIFE_AREA_LABELS[area]
}

export function lifeAreaEmoji(area: LifeArea): ElementEmoji {
  return LIFE_AREA_EMOJI[area]
}

export function lifeAreaPrimaryElements(area: LifeArea): readonly Element[] {
  return LIFE_AREA_PRIMARY_ELEMENTS[area]
}

export function formatElementName(element: Element): string {
  switch (element) {
    case 'wood':
      return 'Wood'
    case 'fire':
      return 'Fire'
    case 'earth':
      return 'Earth'
    case 'metal':
      return 'Metal'
    case 'water':
      return 'Water'
    default:
      return element
  }
}

