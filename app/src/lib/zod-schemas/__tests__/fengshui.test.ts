import { describe, it, expect } from 'vitest'
import { FengShuiInsights, validateFengShuiInsights } from '../fengshui'

function rec(priority: number, area: 'bedroom'|'entrance'|'study'|'living'|'workstation') {
  return {
    area,
    action: `Action ${priority}`,
    rationale: `Because ${priority}`,
    priority,
  }
}

const valid = {
  recos: [
    rec(1, 'bedroom'),
    rec(2, 'entrance'),
    rec(3, 'study'),
    rec(4, 'living'),
    rec(5, 'workstation'),
    rec(6, 'bedroom'),
  ],
}

describe('FengShuiInsights schema', () => {
  it('accepts valid recos (6–10 items)', () => {
    const res = FengShuiInsights.safeParse(valid)
    expect(res.success).toBe(true)
  })

  it('rejects fewer than 6 recos', () => {
    const bad = { recos: valid.recos.slice(0, 5) }
    const res = validateFengShuiInsights(bad)
    expect(res.ok).toBe(false)
  })

  it('rejects duplicate priority values', () => {
    const bad = { recos: [...valid.recos.slice(0, 5), rec(1, 'living')] }
    const res = validateFengShuiInsights(bad)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.errors.join('\n')).toMatch(/duplicate priority/i)
  })
})

