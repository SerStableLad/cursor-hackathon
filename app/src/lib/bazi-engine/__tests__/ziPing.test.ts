import { describe, it, expect } from 'vitest'
import { computeZiPing } from '../ziPing'

describe('Zi Ping (stubbed pillars)', () => {
  it('returns hour pillar when time is present', { timeout: 2000 }, () => {
    const out = computeZiPing({ iso: '1990-02-04T15:30:00Z', timezone: 'UTC', hasTime: true })
    expect(out.pillars.hour).toBeDefined()
    expect(out.accuracy).toBe('full')
    expect(out.dayMaster).toBe(out.pillars.day.stem)
  })

  it('omits hour and marks partial when time missing', { timeout: 2000 }, () => {
    const out = computeZiPing({ iso: '1988-07-12T00:00:00Z', timezone: 'UTC', hasTime: false })
    expect(out.pillars.hour).toBeUndefined()
    expect(out.accuracy).toBe('partial')
  })

  it('is deterministic for same input', { timeout: 2000 }, () => {
    const a = computeZiPing({ iso: '2000-01-01T00:00:00Z', timezone: 'UTC', hasTime: true })
    const b = computeZiPing({ iso: '2000-01-01T00:00:00Z', timezone: 'UTC', hasTime: true })
    expect(a).toEqual(b)
  })
})

