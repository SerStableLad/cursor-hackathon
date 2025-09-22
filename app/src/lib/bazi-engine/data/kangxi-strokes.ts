import { getStrokeSync, preloadUnihan, setStrokeOverride, clearStrokeOverrides } from './strokeProviders'
// If a character is missing, `getStroke` throws an `ERR_UNKNOWN_CHAR`.
export class UnknownCharacterError extends Error {
  code = 'ERR_UNKNOWN_CHAR'
  constructor(public char: string) {
    super(`Unknown character in stroke dictionary: ${char}`)
  }
}

export function getStroke(c: string): number {
  const n = getStrokeSync(c)
  if (typeof n !== 'number') {
    // kick off preload in background for next call, but keep sync API stable
    void preloadUnihan()
    throw new UnknownCharacterError(c)
  }
  return n
}

export { preloadUnihan, setStrokeOverride, clearStrokeOverrides }
