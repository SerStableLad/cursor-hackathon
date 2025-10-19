import { describe, expect, it } from 'vitest'

import {
  buildOpportunity,
  buildRisk,
  normalizeCategoryAlias,
  normalizeEvents,
} from '../normalizers'

describe('normalizeCategoryAlias', () => {
  it('maps common variants to canonical categories', () => {
    expect(normalizeCategoryAlias('relationship')).toBe('relationships')
    expect(normalizeCategoryAlias('Personal Growth')).toBe('personalGrowth')
    expect(normalizeCategoryAlias('wealth')).toBe('wealth')
    expect(normalizeCategoryAlias('unknown')).toBeUndefined()
  })
})

describe('normalizeEvents', () => {
  it('parses strings and object variants with chance values', () => {
    const result = normalizeEvents([
      'Mentor offer 60%',
      { event: 'New project pitch', probability: 0.45 },
      { description: 'Fresh collaboration', likelihood: '30%' },
      { name: 'Mentor offer 60%' },
    ])

    expect(result).toEqual([
      { event: 'Mentor offer', chance: 60 },
      { event: 'New project pitch', chance: 45 },
      { event: 'Fresh collaboration', chance: 30 },
    ])
  })
})

describe('sentence shaping helpers', () => {
  it('builds opportunities from the leading summary sentence', () => {
    const shaped = buildOpportunity('Momentum is building. Expect new support soon.', 'career')
    expect(shaped).toBe('Translate this into action: Momentum is building.')
  })

  it('falls back to default risk framing when none provided', () => {
    const shaped = buildRisk(undefined, 'Momentum is building. Expect new support soon.', 'wealth')
    expect(shaped).toMatch(/Be aware of how this wealth focus could overextend you\./)
    expect(shaped).toMatch(/Momentum is building\./)
  })
})
