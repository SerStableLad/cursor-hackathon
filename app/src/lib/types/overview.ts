// Types for rule-based Overview generator (no Zod, deterministic outputs)

export type OverviewCategory = 'health' | 'wealth' | 'career' | 'relationships' | 'personalGrowth'

export type OverviewCard = {
  category: OverviewCategory
  headline: string
  insight: string
}

export type OverviewResult = {
  summary: string
  cards: OverviewCard[]
}

