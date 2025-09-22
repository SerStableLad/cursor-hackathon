import type { DerivedSnapshot } from './zod-schemas/derived'

// Keys that must never appear beyond the local engine boundary
const RAW_KEYS = new Set(['name', 'birthISODate', 'birthISOTime', 'timezone'])

export function ensureDerivedOnly(candidate: unknown): asserts candidate is DerivedSnapshot {
  if (process.env.NODE_ENV !== 'production') {
    if (candidate && typeof candidate === 'object') {
      for (const k of Object.keys(candidate as any)) {
        if (RAW_KEYS.has(k)) {
          throw new Error(`Privacy violation: raw input field '${k}' must not be persisted or sent`)
        }
      }
    }
  }
}

// Example server boundary function: accept only derived snapshots.
export function persistDerivedSnapshot(_snap: DerivedSnapshot) {
  // No-op here; server/API layer would store derived snapshot only.
  // Intentionally no access to raw input types here.
  return true
}

