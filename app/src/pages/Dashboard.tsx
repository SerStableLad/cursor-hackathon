import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import Card from '../components/ui/card'
import Button from '../components/ui/button'
import Checkbox from '../components/ui/checkbox'
import { useDerivedSnapshot } from '../contexts/DerivedSnapshotContext'
import { generate as generateDaily } from '../lib/rules/daily'

export default function DashboardPage() {
  const noAuth = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('noauth') === '1'
  const { snapshot } = useDerivedSnapshot()
  const [planId, setPlanId] = useState<string | null>(null)
  const [dateTag, setDateTag] = useState<string>('')
  const list = useQuery(api.daily.listTasks, planId ? { planId } as any : 'skip') as any[] | undefined
  const getOrCreate = useMutation(api.daily.getOrCreatePlan)
  const seed = useMutation(api.daily.seedTasks)
  const toggle = useMutation(api.daily.toggleTask)
  const reorder = useMutation(api.daily.reorderTasks)
  async function reorderNearby(idx: number, delta: number) {
    if (!list || !planId) return
    const copy = list.slice()
    const j = idx + delta
    if (j < 0 || j >= copy.length) return
    const tmp = copy[idx]
    copy[idx] = copy[j]
    copy[j] = tmp
    await reorder({ planId: planId as any, orderedItemIds: copy.map((t: any) => t._id) })
  }

  useEffect(() => {
    if (noAuth) return
    const today = new Date()
    const tag = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, '0')}-${String(today.getUTCDate()).padStart(2, '0')}`
    setDateTag(tag)
    void (async () => {
      const id = await getOrCreate({ taskDate: tag })
      setPlanId(id as any)
    })()
  }, [getOrCreate, noAuth])

  const needsSeed = useMemo(() => !!planId && (list?.length ?? 0) === 0, [planId, list])

  async function seedIfNeeded() {
    if (!snapshot || !planId || !dateTag) return
    const out = generateDaily({ derivedSnapshot: snapshot as any, weekTag: dateTag })
    await seed({ planId: planId as any, taskDate: dateTag, tasks: out.tasks as any })
  }

  return (
    <div className="max-w-3xl mx-auto p-6 flex flex-col gap-6">
      <Card>
        <Card.Header>
          <div className="flex items-center justify-between">
            <h2 className="text-xl">Today’s Flow</h2>
            {!noAuth && planId && needsSeed ? (
              <Button onClick={() => void seedIfNeeded()} data-testid="btn-seed-tasks">Generate Tasks</Button>
            ) : null}
          </div>
        </Card.Header>
        <Card.Body>
          {noAuth ? (
            <div className="help-sage">Auth disabled; cannot load tasks.</div>
          ) : !planId ? (
            <div>Loading…</div>
          ) : (
            <ul className="flex flex-col gap-3" data-testid="daily-list">
              {(list ?? []).map((t: any, idx: number) => (
                <li key={t._id} className="flex items-start gap-3">
                  <Checkbox checked={!!t.done} onChange={() => void toggle({ itemId: t._id, field: 'done' })} />
                  <div className="flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-medium">{t.text}</span>
                      <span className="help-sage text-sm">({t.minutes}m {t.elementEmoji})</span>
                    </div>
                    {t.benefit ? (
                      <div className="help-sage text-sm mt-1">{t.benefit}</div>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      disabled={idx === 0}
                      onClick={() => void reorderNearby(idx, -1)}
                      aria-label="Move up"
                    >↑</Button>
                    <Button
                      variant="ghost"
                      disabled={idx === (list?.length ?? 1) - 1}
                      onClick={() => void reorderNearby(idx, +1)}
                      aria-label="Move down"
                    >↓</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card.Body>
      </Card>
    </div>
  )
}

//
