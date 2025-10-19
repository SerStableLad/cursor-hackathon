// Types for rule-based Overview generator (no Zod, deterministic outputs)

import type { LifeArea } from '../lifeAreas'

export type OverviewCategory = LifeArea

export type OverviewCard = {
  category: OverviewCategory
  headline: string
  insight: string
}

export type OverviewResult = {
  summary: string
  cards: OverviewCard[]
}
