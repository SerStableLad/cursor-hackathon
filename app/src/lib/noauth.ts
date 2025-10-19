import { useEffect, useState } from 'react'

/**
 * Returns true when the current location (or provided search string) includes `?noauth=1`.
 * Safely handles server/SSR contexts by defaulting to `false` when `window` is unavailable.
 */
export function getNoAuthFlag(search?: string | null): boolean {
  const source =
    typeof search === 'string'
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : ''

  if (!source) return false

  try {
    return new URLSearchParams(source).get('noauth') === '1'
  } catch {
    return false
  }
}

/**
 * React hook that tracks the `noauth` flag in the URL query string.
 * Updates on history navigation so components can respond to query changes.
 */
export function useNoAuth(search?: string | null): boolean {
  const [noAuth, setNoAuth] = useState(() => getNoAuthFlag(search ?? null))

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleNavigation = () => setNoAuth(getNoAuthFlag(search ?? null))
    window.addEventListener('popstate', handleNavigation)
    window.addEventListener('hashchange', handleNavigation)
    return () => {
      window.removeEventListener('popstate', handleNavigation)
      window.removeEventListener('hashchange', handleNavigation)
    }
  }, [search])

  return noAuth
}
