import { describe, it, expect } from 'vitest'
import { computeDerivedSnapshot } from '../snapshot'
import { validateDerivedSnapshot } from '../../zod-schemas/derived'

describe('Derived Snapshot composer', () => {
  it('produces a valid snapshot with full accuracy', { timeout: 2000 }, () => {
    const snap = computeDerivedSnapshot({
      name: '李明',
      birthISODate: '1990-02-04',
      birthISOTime: '15:30:00Z',
      timezone: 'UTC',
    })
    expect(validateDerivedSnapshot(snap)).toEqual({ ok: true })
    // privacy: no raw input fields on snapshot
    expect((snap as any).name).toBeUndefined()
    expect((snap as any).birthISODate).toBeUndefined()
    expect((snap as any).birthISOTime).toBeUndefined()
  })

  it('marks partial accuracy when time is missing', { timeout: 2000 }, () => {
    const snap = computeDerivedSnapshot({
      name: '王安',
      birthISODate: '1988-07-12',
      timezone: 'UTC',
    })
    expect(snap.accuracy).toBe('partial')
    expect(snap.pillars.hour).toBeUndefined()
  })
})

