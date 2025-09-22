import { describe, it, expect } from 'vitest'
import { analyzeName } from '../nameAnalysis'

describe('Name Analysis (五格剖象法)', () => {
  it('computes grids for 王安 (surname=1)', { timeout: 2000 }, () => {
    const g = analyzeName({ fullName: '王安' })
    expect(g.tiange).toBe(5) // 4+1
    expect(g.renge).toBe(10) // 4+6
    expect(g.dige).toBe(7) // 6 + 1 (single given)
    expect(g.waige).toBe(2) // special case for 1-1
    expect(g.zongge).toBe(10)
    // element tallies sum to 5
    const total = Object.values(g.elementFromGrids).reduce((a, b) => a + b, 0)
    expect(total).toBe(5)
  })

  it('computes grids for 李明 (surname=1)', { timeout: 2000 }, () => {
    const g = analyzeName({ fullName: '李明' })
    expect(g.tiange).toBe(8) // 7+1
    expect(g.renge).toBe(15) // 7+8
    expect(g.dige).toBe(9) // 8 + 1 (single given)
    expect(g.waige).toBe(2) // special case
    expect(g.zongge).toBe(15)
  })

  it('rejects non-Chinese input', { timeout: 2000 }, () => {
    expect(() => analyzeName({ fullName: 'John' })).toThrow()
  })

  it('computes grids for 欧阳修 (surname=2)', { timeout: 2000 }, () => {
    const g = analyzeName({ fullName: '欧阳修', options: { surnameLength: 2 } })
    // Strokes: 欧(15)+阳(17) surname=32, 修(10) given=10
    expect(g.tiange).toBe(33)
    expect(g.renge).toBe(27) // 阳(17) + 修(10)
    expect(g.dige).toBe(11) // single given => +1
    expect(g.zongge).toBe(42)
    expect(g.waige).toBe(16) // outer (欧 15) + 1
  })
})
