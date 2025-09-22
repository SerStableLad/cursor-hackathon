import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// We will stub the env flag and (re)import modules per test to exercise dense path

async function importDenseModules() {
  // Ensure fresh module state to pick up env flag
  vi.resetModules()
  const strokes = await import('../data/kangxi-strokes')
  const provider = await import('../data/strokeProviders')
  return { strokes, provider }
}

describe('Dense Stroke Tables (feature-flagged)', () => {
  beforeEach(() => {
    // Enable dense mode for these tests
    vi.stubEnv('VITE_USE_DENSE_STROKES', '1')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('preloads dense data once; 梁 throws before preload then resolves to 11', async () => {
    const { strokes, provider } = await importDenseModules()
    // clean state
    strokes.clearStrokeOverrides()
    provider.__resetUnihanForTests()

    // Before preload, 梁 should throw UnknownCharacterError (not in base table)
    expect(() => strokes.getStroke('梁')).toThrowError(strokes.UnknownCharacterError)

    const before = provider.__getUnihanLoadCount()
    await strokes.preloadUnihan()
    await strokes.preloadUnihan()
    const after = provider.__getUnihanLoadCount()
    expect(after - before).toBe(1)

    // After preload, 梁 resolves and remains stable
    expect(strokes.getStroke('梁')).toBe(11)
    expect(strokes.getStroke('梁')).toBe(11)
  })

  it('发 prefers Kangxi from 發 (12) and respects overrides', async () => {
    const { strokes, provider } = await importDenseModules()
    strokes.clearStrokeOverrides()
    provider.__resetUnihanForTests()
    await strokes.preloadUnihan()

    expect(strokes.getStroke('发')).toBe(12)
    strokes.setStrokeOverride('发', 13)
    expect(strokes.getStroke('发')).toBe(13)
    strokes.clearStrokeOverrides()
    expect(strokes.getStroke('发')).toBe(12)
  })

  it('欧=15 and 阳=17 remain correct with dense loaded', async () => {
    const { strokes, provider } = await importDenseModules()
    provider.__resetUnihanForTests()
    await strokes.preloadUnihan()
    expect(strokes.getStroke('欧')).toBe(15)
    expect(strokes.getStroke('阳')).toBe(17)
  })

  it('non-BMP 𠮷 remains unsupported and throws', async () => {
    const { strokes, provider } = await importDenseModules()
    provider.__resetUnihanForTests()
    await strokes.preloadUnihan()
    expect(() => strokes.getStroke('𠮷')).toThrowError(strokes.UnknownCharacterError)
  })

  it('does not perform network fetch in dense mode', async () => {
    const { strokes, provider } = await importDenseModules()
    provider.__resetUnihanForTests()
    const originalFetch = (globalThis as any).fetch
    ;(globalThis as any).fetch = vi.fn()
    try {
      await strokes.preloadUnihan()
      strokes.getStroke('梁')
      expect((globalThis as any).fetch).not.toHaveBeenCalled()
    } finally {
      ;(globalThis as any).fetch = originalFetch
    }
  })
})

