// Types for rule-based Daily generator (no Zod, deterministic outputs)

import type { ElementEmoji } from './elementEmoji'

export type DailyRulesInput = {
  derivedSnapshot: unknown // caller provides validated DerivedSnapshot elsewhere
  weekTag: string // e.g., "2025-W36"; used as a seed for determinism
}

export type DailyTask = {
  text: string
  elementEmoji: ElementEmoji
  minutes: number // 5–20 inclusive
  benefit?: string
}

export type DailyRulesOutput = {
  tasks: DailyTask[]
  mantraOfTheDay?: string
}
