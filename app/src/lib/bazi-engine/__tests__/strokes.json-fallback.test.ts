import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

async function importFresh() {
  vi.resetModules()
  const strokes = await import('../data/kangxi-strokes')
  const provider = await import('../data/strokeProviders')
  return { strokes, provider }
}

describe('JSON fallback when dense disabled', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_DENSE_STROKES', '0')
    vi.stubEnv('UNIHAN_INCLUDE_EXT_A', '0')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('loads Unihan JSON once and resolves strokes', async () => {
    const { strokes, provider } = await importFresh()
    provider.__resetUnihanForTests()
    const before = provider.__getUnihanLoadCount()
    await strokes.preloadUnihan()
    await strokes.preloadUnihan()
    const after = provider.__getUnihanLoadCount()
    expect(after - before).toBe(1)
    expect(strokes.getStroke('梁')).toBe(11)
  })
})

