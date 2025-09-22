import { describe, it, expect } from 'vitest'
import type { DerivedSnapshot } from '../../zod-schemas/derived'
import { ensureDerivedOnly, persistDerivedSnapshot } from '../../privacy'

describe('Privacy Guards', () => {
  it('type-level: functions accept only DerivedSnapshot (excess properties rejected)', () => {
    // Construct a minimal valid snapshot value
    const valid: DerivedSnapshot = {
      pillars: {
        year: { stem: 'Jia', branch: 'Zi', hiddenStems: ['Gui'] },
        month: { stem: 'Yi', branch: 'Chou', hiddenStems: ['Ji', 'Gui'] },
        day: { stem: 'Bing', branch: 'Yin', hiddenStems: ['Jia', 'Bing', 'Wu'] },
        hour: undefined,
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
      accuracy: 'partial',
    }

    // OK: accepts derived type
    expect(persistDerivedSnapshot(valid)).toBe(true)

    // @ts-expect-error raw input fields must not be accepted by server boundary
    persistDerivedSnapshot({ ...valid, name: '李明' })
  })

  it('runtime guard: throws if raw input-like keys are present (dev/test only)', () => {
    const obj: any = { name: '王安', somethingElse: true }
    expect(() => ensureDerivedOnly(obj)).toThrow(/Privacy violation/)

    const ok: any = { pillars: {}, dayMaster: 'Jia', elementScores: {}, imbalanceSummary: {}, nameAnalysis: {}, accuracy: 'full' }
    // Does not validate schema here; only enforces absence of raw keys.
    expect(() => ensureDerivedOnly(ok)).not.toThrow()
  })
})

