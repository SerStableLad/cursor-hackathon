import { describe, it, expect } from 'vitest'
import { GOLDENS } from '../__fixtures__/golden'
import { computeDerivedSnapshot } from '../snapshot'

describe('Zi Ping golden fixtures', () => {
  for (const g of GOLDENS) {
    it(`matches expected: ${g.label}`, { timeout: 2000 }, () => {
      const snap = computeDerivedSnapshot(g.input)
      const exp = g.expected
      expect(snap.dayMaster).toBe(exp.dayMaster)
      expect({
        year: { stem: snap.pillars.year.stem, branch: snap.pillars.year.branch },
        month: { stem: snap.pillars.month.stem, branch: snap.pillars.month.branch },
        day: { stem: snap.pillars.day.stem, branch: snap.pillars.day.branch },
        hour: snap.pillars.hour ? { stem: snap.pillars.hour.stem, branch: snap.pillars.hour.branch } : undefined,
      }).toEqual(exp.pillars)
      expect(snap.accuracy).toBe(exp.accuracy)
      expect(snap.elementScores).toEqual(exp.elementScores)
    })
  }
})

