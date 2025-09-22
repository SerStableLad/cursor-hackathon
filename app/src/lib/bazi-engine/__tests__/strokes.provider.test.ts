import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import * as strokes from '../data/kangxi-strokes'
import * as provider from '../data/strokeProviders'
import { getStroke } from '../data/kangxi-strokes'
import { analyzeName } from '../nameAnalysis'

describe('Kangxi Stroke Provider Chain', () => {
  beforeEach(() => {
    // Ensure overrides are clean per test
    strokes.clearStrokeOverrides()
    provider.__resetUnihanForTests()
  })

  afterEach(() => {
    strokes.clearStrokeOverrides()
  })

  it('falls back to Unihan on miss (梁 → 11) after preload', async () => {
    // First, without preload, expect UnknownCharacterError
    expect(() => getStroke('梁')).toThrowError(strokes.UnknownCharacterError)

    // Preload Unihan, then it should resolve
    await strokes.preloadUnihan()
    expect(getStroke('梁')).toBe(11)
    // Subsequent calls are cached
    expect(getStroke('梁')).toBe(11)
  })

  it('analyzeName succeeds for names containing 梁 after preload', async () => {
    await strokes.preloadUnihan()
    const grid = analyzeName({ fullName: '王梁', options: { surnameLength: 1 } })
    // 王=4, 梁=11
    expect(grid.tiange).toBe(5)
    expect(grid.renge).toBe(15)
    expect(grid.dige).toBe(12)
    // Special 1-1 name rule → Waige=2
    expect(grid.waige).toBe(2)
    expect(grid.zongge).toBe(15)
  })

  it('汉/漢 mapping resolves in given names after preload', async () => {
    provider.__resetUnihanForTests()
    await strokes.preloadUnihan()
    const n = strokes.getStroke('汉')
    expect(typeof n).toBe('number')
    const grid = analyzeName({ fullName: '王汉', options: { surnameLength: 1 } })
    expect(grid.renge).toBe(strokes.getStroke('王') + strokes.getStroke('汉'))
  })

  it('common simplified given-name characters resolve via traditional variants', async () => {
    await strokes.preloadUnihan()
    const chars = ['张', '刘', '陈', '炜']
    for (const c of chars) {
      const n = strokes.getStroke(c)
      expect(typeof n).toBe('number')
      // ensure analyzeName does not throw
      const grid = analyzeName({ fullName: `王${c}`, options: { surnameLength: 1 } })
      expect(grid.zongge).toBeGreaterThan(0)
    }
  })

  it('ambiguous mapping selects deterministic variant (prefer kangxi) and supports override', async () => {
    await strokes.preloadUnihan()
    const before = strokes.getStroke('发') // should select 發.kangxi per policy
    expect(before).toBe(12)
    strokes.setStrokeOverride('发', 13)
    expect(strokes.getStroke('发')).toBe(13)
    strokes.clearStrokeOverrides()
    expect(strokes.getStroke('发')).toBe(12)
  })

  it('maps simplified to traditional counts (欧→歐=15, 阳→陽=17)', async () => {
    // Base table already contains these mapped values; ensure stability
    expect(getStroke('欧')).toBe(15)
    expect(getStroke('阳')).toBe(17)
    // And after preload (no change)
    await strokes.preloadUnihan()
    expect(getStroke('欧')).toBe(15)
    expect(getStroke('阳')).toBe(17)
  })

  it('unknown after Unihan still throws with ERR_UNKNOWN_CHAR', async () => {
    await strokes.preloadUnihan()
    try {
      getStroke('𠮷')
      throw new Error('Expected to throw')
    } catch (e: any) {
      expect(e).toBeInstanceOf(strokes.UnknownCharacterError)
      expect(e.code).toBe('ERR_UNKNOWN_CHAR')
      expect(e.char).toBe('𠮷')
    }
  })

  it('user override persists and takes precedence', () => {
    // Sanity baseline
    expect(getStroke('李')).toBe(7)
    // Override
    strokes.setStrokeOverride('李', 9)
    expect(getStroke('李')).toBe(9)
    strokes.clearStrokeOverrides()
    expect(getStroke('李')).toBe(7)
  })

  it('does not perform network fetch; uses bundle import only', async () => {
    const originalFetch = (globalThis as any).fetch
    ;(globalThis as any).fetch = vi.fn()
    try {
      await strokes.preloadUnihan()
      getStroke('梁')
      expect((globalThis as any).fetch).not.toHaveBeenCalled()
    } finally {
      ;(globalThis as any).fetch = originalFetch
    }
  })

  it('lazy-loads Unihan JSON at most once', async () => {
    const before = provider.__getUnihanLoadCount()
    await strokes.preloadUnihan()
    await strokes.preloadUnihan()
    const after = provider.__getUnihanLoadCount()
    expect(after - before).toBe(1)
  })
})
