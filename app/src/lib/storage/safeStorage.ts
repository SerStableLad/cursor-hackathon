const loggedKeys = new Set<string>()

export type LogMethod = (message?: any, ...optionalParams: any[]) => void

function logOnce(key: string, action: 'read' | 'write' | 'remove', error: unknown, logger: LogMethod = console.warn) {
  const combined = `${action}:${key}`
  if (loggedKeys.has(combined)) return
  loggedKeys.add(combined)
  const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
  logger(`[storage:${action}] ${key} failed (${detail})`)
}

function canUseLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.localStorage
  } catch {
    return false
  }
}

export function readString(key: string, logger: LogMethod = console.warn): string | null {
  if (!canUseLocalStorage()) return null
  try {
    return window.localStorage.getItem(key)
  } catch (error) {
    logOnce(key, 'read', error, logger)
    return null
  }
}

export function writeString(key: string, value: string, logger: LogMethod = console.warn): boolean {
  if (!canUseLocalStorage()) return false
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch (error) {
    logOnce(key, 'write', error, logger)
    return false
  }
}

export function remove(key: string, logger: LogMethod = console.warn): boolean {
  if (!canUseLocalStorage()) return false
  try {
    window.localStorage.removeItem(key)
    return true
  } catch (error) {
    logOnce(key, 'remove', error, logger)
    return false
  }
}

export function readJSON<T>(key: string, fallback: T, logger: LogMethod = console.warn): T {
  const raw = readString(key, logger)
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch (error) {
    logOnce(key, 'read', error, logger)
    return fallback
  }
}

export function writeJSON<T>(key: string, value: T, logger: LogMethod = console.warn): boolean {
  try {
    return writeString(key, JSON.stringify(value), logger)
  } catch (error) {
    logOnce(key, 'write', error, logger)
    return false
  }
}

export function __resetStorageLogsForTests() {
  loggedKeys.clear()
}
