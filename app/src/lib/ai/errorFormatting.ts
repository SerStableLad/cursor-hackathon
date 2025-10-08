const DEFAULT_MAX_ERROR_LENGTH = 120

function coerceErrorString(error: unknown): string {
  if (error instanceof Error) {
    if (error.message && typeof error.message === 'string') return error.message
    return String(error)
  }
  if (typeof error === 'string') return error
  if (error == null) return ''
  return String(error)
}

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function truncate(value: string, limit: number, withEllipsis: boolean): string {
  if (limit <= 0) return ''
  if (value.length <= limit) return value
  if (!withEllipsis || limit <= 3) {
    return value.slice(0, limit)
  }
  return `${value.slice(0, limit - 3)}...`
}

export function formatErrorForPrompt(error: unknown, limit = DEFAULT_MAX_ERROR_LENGTH): string | null {
  const normalized = collapseWhitespace(coerceErrorString(error))
  if (!normalized) return null
  return truncate(normalized, limit, true)
}

export function formatErrorForTelemetry(error: unknown, limit = DEFAULT_MAX_ERROR_LENGTH): string {
  const normalized = collapseWhitespace(coerceErrorString(error))
  if (!normalized) return ''
  return truncate(normalized, limit, false)
}

export { DEFAULT_MAX_ERROR_LENGTH }
