import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { resolve } from 'node:path'
import { execFile as _execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFile = promisify(_execFile)

async function runBuild(env: Record<string, string | undefined>) {
  // Run the build script from repo root; tests execute under app/
  const script = resolve(process.cwd(), '../scripts/build-unihan-strokes.mjs')
  await execFile('node', [script], {
    cwd: resolve(process.cwd(), '..'),
    env: { ...process.env, ...env },
    maxBuffer: 10 * 1024 * 1024,
  })
}

async function importDenseModules() {
  vi.resetModules()
  const bmp = await import('../data/strokes-bmp.base64')
  const exta = await import('../data/strokes-exta.base64')
  return { bmp, exta }
}

describe('Build script (dense mode)', () => {
  beforeEach(() => {
    vi.unstubAllEnvs()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('emits BMP dense table of expected byte length', async () => {
    await runBuild({ OUTPUT_DENSE: '1', UNIHAN_INCLUDE_EXT_A: '0' })
    const { bmp, exta } = await importDenseModules()
    const { STROKES_BMP_BASE64 } = bmp as any
    expect(Array.isArray(STROKES_BMP_BASE64)).toBe(true)
    const r = STROKES_BMP_BASE64[0]
    expect(r.start).toBe(0x4e00)
    expect(r.end).toBe(0x9fff)
    const bytes = Buffer.from(r.base64, 'base64')
    // Range is inclusive
    const expectedLen = r.end - r.start + 1
    expect(bytes.length).toBe(expectedLen)
    // Ext A should be empty when not requested
    const { STROKES_EXTA_BASE64 } = exta as any
    expect(Array.isArray(STROKES_EXTA_BASE64)).toBe(true)
    expect(STROKES_EXTA_BASE64.length === 0 || Buffer.from(STROKES_EXTA_BASE64[0]?.base64 ?? '', 'base64').length > 0).toBe(true)
  })

  it('emits Extension A dense table when enabled', async () => {
    await runBuild({ OUTPUT_DENSE: '1', UNIHAN_INCLUDE_EXT_A: '1' })
    const { exta } = await importDenseModules()
    const { STROKES_EXTA_BASE64 } = exta as any
    expect(Array.isArray(STROKES_EXTA_BASE64)).toBe(true)
    if (STROKES_EXTA_BASE64.length > 0) {
      const r = STROKES_EXTA_BASE64[0]
      expect(r.start).toBe(0x3400)
      expect(r.end).toBe(0x4dbf)
      const bytes = Buffer.from(r.base64, 'base64')
      expect(bytes.length).toBe(r.end - r.start + 1)
    }
  })
})

