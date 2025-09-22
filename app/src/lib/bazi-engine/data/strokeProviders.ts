import { KANGXI_STROKES_BASE } from './baseStrokes'
// Dense base64 tables (generated or minimal stubs for tests)
// Imported lazily; types only referenced here to avoid bundling cost when disabled.
type DenseRangeBase64 = { start: number; end: number; base64: string }

// Minimal Unihan entry shape for our needs
export type UnihanEntry = {
  total?: number
  kangxi?: number
  tradOf?: string[]
  simpOf?: string[]
}
export type UnihanBundle = Record<string, UnihanEntry>

// Local override storage (browser: localStorage; SSR/tests: in-memory)
const OVERRIDE_STORAGE_KEY = 'stroke-overrides:v1'
const overrideMap = new Map<string, number>()
let overridesLoaded = false

function canUseLocalStorage() {
  try {
    return typeof window !== 'undefined' && 'localStorage' in window
  } catch {
    return false
  }
}

function loadOverrides() {
  if (overridesLoaded) return
  overridesLoaded = true
  if (!canUseLocalStorage()) return
  try {
    const raw = window.localStorage.getItem(OVERRIDE_STORAGE_KEY)
    if (!raw) return
    const obj = JSON.parse(raw) as Record<string, number>
    for (const [k, v] of Object.entries(obj)) overrideMap.set(k, v)
  } catch {
    // ignore parse errors
  }
}

function persistOverrides() {
  if (!canUseLocalStorage()) return
  try {
    const obj: Record<string, number> = {}
    for (const [k, v] of overrideMap.entries()) obj[k] = v
    window.localStorage.setItem(OVERRIDE_STORAGE_KEY, JSON.stringify(obj))
  } catch {
    // ignore storage errors
  }
}

export function setStrokeOverride(char: string, count: number) {
  loadOverrides()
  overrideMap.set(char, count)
  persistOverrides()
  // also seed sync cache
  SYNC_CACHE.set(char, count)
}

export function clearStrokeOverrides() {
  overrideMap.clear()
  persistOverrides()
  // Clear sync cache to avoid stale override values
  SYNC_CACHE.clear()
}

export function getStrokeOverride(char: string): number | undefined {
  loadOverrides()
  return overrideMap.get(char)
}

// UniHan bundle loader (exported for test spying)
let UNIHAN_LOAD_COUNT = 0
export function __getUnihanLoadCount() {
  // Reflect total dense+json loads for a stable public counter
  return UNIHAN_LOAD_COUNT + DENSE_LOAD_COUNT
}
export const loadUnihan = async (): Promise<UnihanBundle> => {
  UNIHAN_LOAD_COUNT += 1
  const mod = await import('./unihan-strokes.json')
  // Vite/Vitest json import packs under default
  return (mod as any).default as UnihanBundle
}

let UNIHAN_PROMISE: Promise<UnihanBundle> | null = null
let UNIHAN_DATA: UnihanBundle | null = null

export async function preloadUnihan(): Promise<void> {
  if (USE_DENSE) {
    await preloadDense()
    return
  }
  if (UNIHAN_DATA) return
  if (!UNIHAN_PROMISE) UNIHAN_PROMISE = loadUnihan()
  UNIHAN_DATA = await UNIHAN_PROMISE
}

// Resolve count from Unihan bundle with simplified↔traditional mapping preference
function resolveFromUnihan(c: string, seen = new Set<string>()): number | undefined {
  if (!UNIHAN_DATA) return undefined
  if (seen.has(c)) return undefined
  seen.add(c)
  const entry = UNIHAN_DATA[c]
  if (!entry) return undefined
  // Prefer traditional form if present (for simplified chars, follow tradOf first)
  if (entry.tradOf && entry.tradOf.length) {
    // Deterministic variant selection: try those with kangxi first
    const trads = [...entry.tradOf]
    trads.sort((a, b) => {
      const ea = UNIHAN_DATA![a]
      const eb = UNIHAN_DATA![b]
      const ak = ea && typeof ea.kangxi === 'number' ? 0 : 1
      const bk = eb && typeof eb.kangxi === 'number' ? 0 : 1
      return ak - bk
    })
    for (const t of trads) {
      const v = resolveFromUnihan(t, seen)
      if (typeof v === 'number') return v
    }
  }
  // Prefer Kangxi counts when available on self, else fall back to total
  const n = (typeof entry.kangxi === 'number' ? entry.kangxi : entry.total)
  if (typeof n === 'number') return n
  // Fallback: for traditional that lacks count, try simplified variants
  if (entry.simpOf && entry.simpOf.length) {
    for (const s of entry.simpOf) {
      const v = resolveFromUnihan(s, seen)
      if (typeof v === 'number') return v
    }
  }
  return undefined
}

// Synchronous cache of resolved strokes to keep getStroke() sync
const SYNC_CACHE = new Map<string, number>()

// Attempt to resolve synchronously through provider chain
export function getStrokeSync(c: string): number | undefined {
  // Overrides
  const ov = getStrokeOverride(c)
  if (typeof ov === 'number') return ov
  // In-memory base table
  const base = KANGXI_STROKES_BASE[c]
  if (typeof base === 'number') return base
  // Sync cache (possibly seeded by preload)
  const cached = SYNC_CACHE.get(c)
  if (typeof cached === 'number') return cached
  // Dense table indexing when loaded
  if (DENSE_TABLES) {
    const cp = c.codePointAt(0)!
    for (const t of DENSE_TABLES) {
      if (cp >= t.start && cp <= t.end) {
        const idx = cp - t.start
        const v = t.data[idx]
        if (v > 0) return v
      }
    }
  }
  // If Unihan is loaded and dense is disabled, try resolve and cache (recursive JSON traversal)
  if (!USE_DENSE && UNIHAN_DATA) {
    const v = resolveFromUnihan(c)
    if (typeof v === 'number') {
      SYNC_CACHE.set(c, v)
      return v
    }
  }
  // Not found synchronously
  return undefined
}

// Helper for tests/internals to ensure and return a stroke count
export async function ensureStroke(c: string): Promise<number> {
  const sync = getStrokeSync(c)
  if (typeof sync === 'number') return sync
  await preloadUnihan()
  const after = getStrokeSync(c)
  if (typeof after === 'number') return after
  throw new Error('Unknown stroke after Unihan preload')
}

// Test-only reset to ensure isolation across tests
export function __resetUnihanForTests() {
  UNIHAN_PROMISE = null
  UNIHAN_DATA = null
  UNIHAN_LOAD_COUNT = 0
  SYNC_CACHE.clear()
  DENSE_TABLES = null
  DENSE_LOAD_COUNT = 0
}

// -------- Dense loader (base64 → Uint8Array) --------

function isTruthyEnv(v: unknown): boolean {
  if (v == null) return false
  const s = String(v).toLowerCase()
  return s === '1' || s === 'true' || s === 'yes'
}

function readEnv(key: string): string | undefined {
  const viteEnv = (import.meta as any)?.env
  if (viteEnv && typeof viteEnv === 'object' && key in viteEnv) {
    return (viteEnv as any)[key]
  }
  if (typeof process !== 'undefined' && (process as any)?.env) {
    return (process as any).env?.[key]
  }
  return undefined
}

// Read feature flag from Vite or Node env.
// Default to dense path unless explicitly disabled.
const USE_DENSE = (() => {
  const raw = readEnv('VITE_USE_DENSE_STROKES')
  return raw == null ? true : isTruthyEnv(raw)
})()

let DENSE_TABLES: { start: number; end: number; data: Uint8Array }[] | null = null
let DENSE_LOAD_COUNT = 0

export function __getDenseLoadCount() { return DENSE_LOAD_COUNT }

function decodeBase64ToBytes(b64: string): Uint8Array {
  // Node: Buffer available
  try {
    // eslint-disable-next-line no-new
    new Uint8Array(0)
    // @ts-ignore Buffer may not exist in browsers
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(b64, 'base64'))
  } catch {
    // ignore
  }
  // Browser fallback
  const bin = (typeof atob === 'function' ? atob(b64) : globalThis.atob!(b64))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function preloadDense() {
  if (DENSE_TABLES) return
  DENSE_LOAD_COUNT += 1
  const tables: { start: number; end: number; data: Uint8Array }[] = []
  const bmpMod: { STROKES_BMP_BASE64: DenseRangeBase64[] } = await import('./strokes-bmp.base64') as any
  for (const r of bmpMod.STROKES_BMP_BASE64) {
    tables.push({ start: r.start, end: r.end, data: decodeBase64ToBytes(r.base64) })
  }
  // Optionally include Ext A when generated; guarded by flag to keep behavior simple for now
  const includeExtA = isTruthyEnv(readEnv('UNIHAN_INCLUDE_EXT_A'))
  if (includeExtA) {
    try {
      const extaMod: { STROKES_EXTA_BASE64: DenseRangeBase64[] } = await import('./strokes-exta.base64') as any
      for (const r of extaMod.STROKES_EXTA_BASE64) {
        tables.push({ start: r.start, end: r.end, data: decodeBase64ToBytes(r.base64) })
      }
    } catch {
      // ignore if not present
    }
  }
  DENSE_TABLES = tables
}
