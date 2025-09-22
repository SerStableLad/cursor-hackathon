import { describe, it, expect } from 'vitest'
import { validateDerivedSnapshot, type DerivedSnapshot } from '../../zod-schemas/derived'

describe('DerivedSnapshot schema (light validator)', () => {
  it('accepts a valid snapshot', { timeout: 2000 }, () => {
    const snap: DerivedSnapshot = {
      pillars: {
        year: { stem: 'Jia', branch: 'Zi', hiddenStems: ['Gui'] },
        month: { stem: 'Yi', branch: 'Chou', hiddenStems: ['Ji', 'Gui'] },
        day: { stem: 'Bing', branch: 'Yin', hiddenStems: ['Jia', 'Bing', 'Wu'] },
        hour: { stem: 'Ding', branch: 'Mao', hiddenStems: ['Yi'] },
      },
      dayMaster: 'Bing',
      elementScores: { wood: 20, fire: 20, earth: 20, metal: 20, water: 20 },
      imbalanceSummary: { dominant: ['wood'], lacking: ['metal'], comment: '' },
      nameAnalysis: {
        tiange: 5,
        dige: 7,
        renge: 10,
        waige: 2,
        zongge: 10,
        elementFromGrids: { wood: 1, fire: 1, earth: 1, metal: 1, water: 1 },
        auspicious: { tiange: true, dige: true, renge: true, waige: true, zongge: true },
      },
      accuracy: 'full',
    }
    expect(validateDerivedSnapshot(snap)).toEqual({ ok: true })
  })

  it('rejects missing keys and out-of-range scores', { timeout: 2000 }, () => {
    const bad: any = {
      pillars: {
        year: { stem: 'Jia', branch: 'Zi', hiddenStems: ['Gui'] },
        month: { stem: 'Yi', branch: 'Chou', hiddenStems: ['Ji', 'Gui'] },
        day: { stem: 'Bing', branch: 'Yin', hiddenStems: ['Jia', 'Bing', 'Wu'] },
      },
      dayMaster: 'NotAStem',
      elementScores: { wood: 120, fire: -3, earth: 0, metal: 0, water: 0 },
      imbalanceSummary: { dominant: ['wood', 'metal', 'earth'], lacking: [], comment: 123 },
      nameAnalysis: {
        tiange: -1,
        dige: 0,
        renge: 10,
        waige: 2,
        zongge: 10,
        elementFromGrids: { wood: 1, fire: 1, earth: 1, metal: 1, water: 1 },
        auspicious: { tiange: true, dige: true, renge: true, waige: true, zongge: true },
      },
      accuracy: 'nope',
    }
    const res = validateDerivedSnapshot(bad)
    expect(res.ok).toBe(false)
    if (res.ok === false) expect(res.errors.length).toBeGreaterThan(0)
  })
})

