import type { CompassDirection } from './constants'

export type OrientationReading = {
  alpha?: number | null
  webkitCompassHeading?: number | null
}

export function normalizeCompassHeading(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const rounded = Math.round(value)
  if (rounded < 0) return 0
  if (rounded > 360) return 360
  return rounded
}

export function extractCompassHeading(reading: OrientationReading): number | null {
  const primary = normalizeCompassHeading(reading.webkitCompassHeading)
  if (primary !== null) return primary
  return normalizeCompassHeading(reading.alpha)
}

const CARDINAL_ORDER: CompassDirection[] = [
  'north',
  'northEast',
  'east',
  'southEast',
  'south',
  'southWest',
  'west',
  'northWest',
]

const CARDINAL_TO_HEADING: Record<CompassDirection, number> = {
  north: 0,
  northEast: 45,
  east: 90,
  southEast: 135,
  south: 180,
  southWest: 225,
  west: 270,
  northWest: 315,
  center: 0,
  unknown: 0,
}

export const COMPASS_DIRECTION_LABELS: Record<CompassDirection, string> = {
  north: 'North',
  northEast: 'North-East',
  east: 'East',
  southEast: 'South-East',
  south: 'South',
  southWest: 'South-West',
  west: 'West',
  northWest: 'North-West',
  center: 'Center',
  unknown: 'Unknown',
}

export function headingToDirection(value: number | null | undefined): CompassDirection {
  const normalized = normalizeCompassHeading(value)
  if (normalized === null) return 'unknown'
  const index = Math.round(normalized / 45) % CARDINAL_ORDER.length
  return CARDINAL_ORDER[index]
}

export function directionToHeading(direction: CompassDirection): number {
  return CARDINAL_TO_HEADING[direction]
}
