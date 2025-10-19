import type { LifeArea } from '../lifeAreas'

export type CharacterCardSourceBadge = {
  label: string
  source: 'bazi'
}

export type CharacterCardEntry = {
  id: string
  text: string
  source: 'bazi'
  ariaLabel?: string
}

export type CharacterCard = {
  area: LifeArea
  label: string
  headline: string
  summary: string
  strengths: CharacterCardEntry[]
  weaknesses: CharacterCardEntry[]
  opportunities: CharacterCardEntry[]
  pitfalls: CharacterCardEntry[]
  sourceBadges: CharacterCardSourceBadge[]
}
