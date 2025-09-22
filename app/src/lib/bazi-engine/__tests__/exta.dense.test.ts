import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

async function runBuildWithExtA() {
  const { resolve } = await import('node:path')
  const { execFile: _execFile } = await import('node:child_process')
  const { promisify } = await import('node:util')
  const execFile = promisify(_execFile as any)
  const script = resolve(process.cwd(), '../scripts/build-unihan-strokes.mjs')
  await execFile('node', [script], {
    cwd: resolve(process.cwd(), '..'),
    env: { ...process.env, OUTPUT_DENSE: '1', UNIHAN_INCLUDE_EXT_A: '1' },
    maxBuffer: 10 * 1024 * 1024,
  })
}

async function importFresh() {
  vi.resetModules()
  const strokes = await import('../data/kangxi-strokes')
  const provider = await import('../data/strokeProviders')
  const bmp = await import('../data/strokes-bmp.base64')
  const exta = await import('../data/strokes-exta.base64')
  return { strokes, provider, bmp: bmp as any, exta: exta as any }
}

describe('Extension A support (dense + validation)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_DENSE_STROKES', '1')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('nameAnalysis accepts Ext A when flag enabled and data present', async () => {
    await runBuildWithExtA()
    vi.stubEnv('UNIHAN_INCLUDE_EXT_A', '1')
    const { strokes, provider, exta } = await importFresh()

    // preload dense
    provider.__resetUnihanForTests()
    await strokes.preloadUnihan()

    // Find first Ext A codepoint with non-zero strokes from the dense table
    const r = exta.STROKES_EXTA_BASE64[0]
    const bytes = Buffer.from(r.base64, 'base64')
    let chosen = 0
    for (let i = 0; i < bytes.length; i++) {
      if (bytes[i] > 0) { chosen = r.start + i; break }
    }
    expect(chosen).toBeGreaterThan(0)
    const char = String.fromCodePoint(chosen)

    // Ensure getStroke works for the chosen Ext A char
    expect(typeof strokes.getStroke(char)).toBe('number')

    // Validate analyzeName accepts Ext A characters by not throwing
    const { analyzeName } = await import('../nameAnalysis')
    const grid = analyzeName({ fullName: `王${char}`, options: { surnameLength: 1 } })
    expect(grid.zongge).toBeGreaterThan(0)
  })

  it('nameAnalysis rejects Ext A when flag disabled', async () => {
    vi.stubEnv('UNIHAN_INCLUDE_EXT_A', '0')
    // Ensure module reads current env
    vi.resetModules()
    const { analyzeName } = await import('../nameAnalysis')
    const char = String.fromCodePoint(0x3400)
    expect(() => analyzeName({ fullName: `王${char}`, options: { surnameLength: 1 } })).toThrowError()
  })
})
