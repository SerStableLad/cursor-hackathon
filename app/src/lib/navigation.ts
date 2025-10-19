type NavigateState = Record<string, unknown> | null | undefined

export interface NavigateOptions {
  replace?: boolean
  state?: NavigateState
}

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.history !== 'undefined'
}

export function updateHistoryPath(path: string, { replace = false, state = {} }: NavigateOptions = {}): boolean {
  if (!isBrowser()) return false

  const method: 'pushState' | 'replaceState' = replace ? 'replaceState' : 'pushState'

  try {
    window.history[method](state, '', path)
    window.dispatchEvent(new PopStateEvent('popstate', { state: state ?? null }))
    return true
  } catch {
    try {
      if (replace && typeof window.location.replace === 'function') {
        window.location.replace(path)
      } else {
        window.location.assign(path)
      }
    } catch {
      window.location.href = path
    }
    return false
  }
}

export function pushPath(path: string, options?: Omit<NavigateOptions, 'replace'>): boolean {
  return updateHistoryPath(path, { ...options, replace: false })
}

export function replacePath(path: string, options?: Omit<NavigateOptions, 'replace'>): boolean {
  return updateHistoryPath(path, { ...options, replace: true })
}
