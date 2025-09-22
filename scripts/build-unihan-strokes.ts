/* eslint-env node */
/* eslint-disable no-console */
// Offline build script to generate unihan-strokes.json from Unihan text files.
// Inputs expected under: third_party/unihan/
//  - Unihan_DictionaryLikeData.txt (kTotalStrokes)
//  - Unihan_Variants.txt (kTraditionalVariant/kSimplifiedVariant)
// Output: app/src/lib/bazi-engine/data/unihan-strokes.json

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { Buffer } from 'node:buffer'

type Entry = {
  total?: number
  kangxi?: number
  tradOf?: string[]
  simpOf?: string[]
}

function parseCodepoint(uPlus: string): string | null {
  // U+4E00 style to actual char
  const m = /^U\+([0-9A-F]{4,6})$/i.exec(uPlus)
  if (!m) return null
  const cp = parseInt(m[1], 16)
  // Default include CJK Unified Ideographs; optionally include Extension A via env
  const includeExtA = process.env.UNIHAN_INCLUDE_EXT_A === '1' || process.env.UNIHAN_INCLUDE_EXT_A === 'true'
  const inBMP = cp >= 0x4e00 && cp <= 0x9fff
  const inExtA = includeExtA && cp >= 0x3400 && cp <= 0x4dbf
  if (!inBMP && !inExtA) return null
  return String.fromCodePoint(cp)
}

function parseDictionaryLikeData(path: string, out: Map<string, Entry>): void {
  const raw = readFileSync(path, 'utf8')
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue
    // U+4E00\tkTotalStrokes\t1
    const [code, prop, val] = line.split('\t')
    if (!code || !prop || !val) continue
    const ch = parseCodepoint(code)
    if (!ch) continue
    if (prop === 'kTotalStrokes') {
      const n = Number(val.split(' ')[0])
      if (!Number.isFinite(n)) continue
      const e = out.get(ch) ?? {}
      e.total = n
      out.set(ch, e)
    }
  }
}

function parseTotalsFromIRG(path: string, out: Map<string, Entry>): void {
  const raw = readFileSync(path, 'utf8')
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue
    // U+6F22\tkTotalStrokes\t14
    const [code, prop, val] = line.split('\t')
    if (!code || !prop || !val) continue
    if (prop !== 'kTotalStrokes') continue
    const ch = parseCodepoint(code)
    if (!ch) continue
    const n = Number(val.split(' ')[0])
    if (!Number.isFinite(n)) continue
    const e = out.get(ch) ?? {}
    e.total = n
    out.set(ch, e)
  }
}

function parseVariants(path: string, out: Map<string, Entry>): void {
  const raw = readFileSync(path, 'utf8')
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue
    // U+5929\tkSimplifiedVariant\tU+5929
    const [code, prop, val] = line.split('\t')
    if (!code || !prop || !val) continue
    const ch = parseCodepoint(code)
    if (!ch) continue
    const targets = val.split(' ').map(parseCodepoint).filter(Boolean) as string[]
    if (prop === 'kSimplifiedVariant') {
      const e = out.get(ch) ?? {}
      e.simpOf = [...new Set([...(e.simpOf ?? []), ...targets])]
      out.set(ch, e)
    } else if (prop === 'kTraditionalVariant') {
      const e = out.get(ch) ?? {}
      e.tradOf = [...new Set([...(e.tradOf ?? []), ...targets])]
      out.set(ch, e)
    }
  }
}

// Optional: compute Kangxi totals using kRSKangXi with a provided radical stroke map
function loadRadicalStrokeMap(baseDir: string): Record<number, number> | null {
  const p = join(baseDir, 'third_party', 'unihan', 'kangxi_radical_strokes.json')
  if (!existsSync(p)) return null
  try {
    const obj = JSON.parse(readFileSync(p, 'utf8')) as Record<string, number>
    const out: Record<number, number> = {}
    for (const [k, v] of Object.entries(obj)) out[Number(k)] = v
    return out
  } catch {
    return null
  }
}

function parseKRSKangXi(
  path: string,
  out: Map<string, Entry>,
  radicalStrokes: Record<number, number> | null,
): void {
  if (!existsSync(path)) return
  const raw = readFileSync(path, 'utf8')
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue
    // U+6F22\tkRSKangXi\t85.9  (漢)
    const [code, prop, val] = line.split('\t')
    if (prop !== 'kRSKangXi') continue
    const ch = parseCodepoint(code)
    if (!ch) continue
    const e = out.get(ch) ?? {}
    // Prefer entries without apostrophe; format: radical['] . additional
    const parts = val.split(' ').filter(Boolean)
    parts.sort((a, b) => (a.includes("'") ? 1 : 0) - (b.includes("'") ? 1 : 0))
    const chosen = parts[0]
    const m = /^(\d+)'?\.(\d+)$/.exec(chosen)
    if (m && radicalStrokes) {
      const radicalIndex = Number(m[1])
      const add = Number(m[2])
      const rs = radicalStrokes[radicalIndex]
      if (Number.isFinite(rs) && Number.isFinite(add)) e.kangxi = rs + add
    }
    out.set(ch, e)
  }
}

function main(): void {
  const baseDir = process.cwd()
  const inDir = join(baseDir, 'third_party', 'unihan')
  const dictPath = join(inDir, 'Unihan_DictionaryLikeData.txt')
  const varPath = join(inDir, 'Unihan_Variants.txt')
  const rsPath = join(inDir, 'Unihan_RadicalStrokeCounts.txt')
  const irgPath = join(inDir, 'Unihan_IRGSources.txt')
  const outPath = join(baseDir, 'app', 'src', 'lib', 'bazi-engine', 'data', 'unihan-strokes.json')

  if (!existsSync(dictPath) || !existsSync(varPath)) {
    console.error('Missing Unihan input files. Expected at: ', inDir)
    process.exit(1)
  }

  const map = new Map<string, Entry>()
  parseDictionaryLikeData(dictPath, map)
  parseVariants(varPath, map)
  if (existsSync(irgPath)) parseTotalsFromIRG(irgPath, map)
  const radicalStrokes = loadRadicalStrokeMap(baseDir)
  parseKRSKangXi(rsPath, map, radicalStrokes)
  // Fallback: set kangxi = total when missing
  for (const [ch, e] of map.entries()) {
    if (typeof e.kangxi !== 'number' && typeof e.total === 'number') e.kangxi = e.total
    map.set(ch, e)
  }

  const obj = Object.fromEntries([...map.entries()].sort(([a], [b]) => a.localeCompare(b)))

  const outDir = join(baseDir, 'app', 'src', 'lib', 'bazi-engine', 'data')
  try { mkdirSync(outDir, { recursive: true }) } catch { /* ignore */ }
  const minify = process.env.MINIFY_JSON === '1' || process.env.MINIFY_JSON === 'true'
  writeFileSync(outPath, JSON.stringify(obj, minify ? undefined : null, minify ? 0 : 2), 'utf8')
  console.log('Wrote', outPath)

  // Dense output mode
  const outputDense = process.env.OUTPUT_DENSE === '1' || process.env.OUTPUT_DENSE === 'true'
  if (outputDense) {
    const includeExtA = process.env.UNIHAN_INCLUDE_EXT_A === '1' || process.env.UNIHAN_INCLUDE_EXT_A === 'true'

    function resolveFromMap(ch: string, seen = new Set<string>()): number | undefined {
      if (seen.has(ch)) return undefined
      seen.add(ch)
      const e = map.get(ch)
      if (!e) return undefined
      // Prefer traditional form first (for simplified), then self counts
      if (e.tradOf && e.tradOf.length) {
        const trads = [...e.tradOf]
        trads.sort((a, b) => {
          const ea = map.get(a)
          const eb = map.get(b)
          const ak = ea && typeof ea.kangxi === 'number' ? 0 : 1
          const bk = eb && typeof eb.kangxi === 'number' ? 0 : 1
          return ak - bk
        })
        for (const t of trads) {
          const v = resolveFromMap(t, seen)
          if (typeof v === 'number') return v
        }
      }
      if (typeof e.kangxi === 'number') return e.kangxi
      if (typeof e.total === 'number') return e.total
      if (e.simpOf && e.simpOf.length) {
        for (const s of e.simpOf) {
          const v = resolveFromMap(s, seen)
          if (typeof v === 'number') return v
        }
      }
      return undefined
    }

    function buildDenseRange(start: number, end: number): Uint8Array {
      const len = end - start + 1
      const arr = new Uint8Array(len)
      for (let cp = start; cp <= end; cp++) {
        const ch = String.fromCodePoint(cp)
        const v = resolveFromMap(ch)
        if (typeof v === 'number' && v >= 0 && v <= 255) {
          arr[cp - start] = v
        }
      }
      return arr
    }

    function writeDenseModule(filename: string, start: number, end: number, bytes: Uint8Array) {
      const b64 = Buffer.from(bytes).toString('base64')
      const p = join(outDir, filename)
      const header = `// Auto-generated dense stroke table. Range U+${start.toString(16)}..U+${end.toString(16)} (inclusive)\n` +
        `// Encoding: base64 of 1 byte per codepoint. Unknown=0.\n\n` +
        `export type DenseRangeBase64 = { start: number; end: number; base64: string }\n\n`
      const exportName = filename.startsWith('strokes-bmp') ? 'STROKES_BMP_BASE64' : filename.startsWith('strokes-exta') ? 'STROKES_EXTA_BASE64' : 'DENSE_TABLE_BASE64'
      const body = `export const ${exportName}: DenseRangeBase64[] = [\n  { start: ${start}, end: ${end}, base64: '${b64}' },\n]\n`
      writeFileSync(p, header + body, 'utf8')
      console.log('Wrote', p)
    }

    // BMP
    const BMP_START = 0x4e00, BMP_END = 0x9fff
    const bmp = buildDenseRange(BMP_START, BMP_END)
    writeDenseModule('strokes-bmp.base64.ts', BMP_START, BMP_END, bmp)

    // Extension A (optional)
    if (includeExtA) {
      const A_START = 0x3400, A_END = 0x4dbf
      const exta = buildDenseRange(A_START, A_END)
      writeDenseModule('strokes-exta.base64.ts', A_START, A_END, exta)
    }
  }
}

main()
