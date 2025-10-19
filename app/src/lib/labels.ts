import type { ForecastCategory } from '@/lib/zod-schemas/forecast'
import { isLifeArea, lifeAreaLabel } from './lifeAreas'

/**
 * Returns a human-friendly label for a forecast category.
 * Falls back to capitalizing the first character when the category is unknown.
 */
export function labelForCategory(category: ForecastCategory | string): string {
  if (!category) return ''
  if (isLifeArea(category)) {
    return lifeAreaLabel(category)
  }
  return String(category).replace(/^[a-z]/, (ch) => ch.toUpperCase())
}
