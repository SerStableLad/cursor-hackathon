import { useAction } from 'convex/react'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../../convex/_generated/api'
import type { DerivedSnapshot } from '@/lib/zod-schemas/derived'
import { compute as computeOverview } from '@/lib/overview'

type OverviewResult = ReturnType<typeof computeOverview> | null

export function useOverview(snapshot: DerivedSnapshot | null, noAuth: boolean) {
  const generateOverview = useAction(api.aiOverview.generate)
  const ruleOverview = useMemo<OverviewResult>(
    () => (snapshot ? computeOverview(snapshot, { tone: 'sage' }) : null),
    [snapshot],
  )
  const [overview, setOverview] = useState<OverviewResult>(ruleOverview)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    setOverview(ruleOverview)
  }, [ruleOverview])

  useEffect(() => {
    let cancelled = false
    async function run() {
      if (!snapshot || noAuth) {
        if (!cancelled) {
          setLoading(false)
          setError(null)
          setOverview(ruleOverview)
        }
        return
      }
      setLoading(true)
      try {
        const res = await generateOverview({ derivedSnapshot: snapshot } as any)
        if (!cancelled && res && typeof res === 'object') {
          setOverview(res as any)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err : new Error('Failed to load overview'))
          setOverview(ruleOverview)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [snapshot, noAuth, generateOverview, ruleOverview])

  return { overview, loading, error }
}
