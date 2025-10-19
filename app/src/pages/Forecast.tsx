import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { format, parseISO, startOfISOWeek } from 'date-fns'
import { useAction, useMutation, useQuery } from 'convex/react'
import Card from '@/components/ui/card'
import Button from '@/components/ui/button'
import Explainer from '@/components/patterns/Explainer'
import ForecastTimeline, { type WeeklyForecastCard } from '@/components/forecast/ForecastTimeline'
import DailyTasksPanel, { type DailyTaskRecord } from '@/components/forecast/DailyTasksPanel'
import { useDerivedSnapshot } from '@/contexts/DerivedSnapshotContext'
import { useNoAuth } from '@/lib/noauth'
import { pushPath } from '@/lib/navigation'
import { api } from '../../convex/_generated/api'

const DEFAULT_WEEKS = 3

type ForecastPageProps = {
  navigate?: (path: string) => void
}

function normalizeWeekKey(input: string) {
  const parsed = parseISO(input)
  if (!Number.isNaN(parsed.getTime())) {
    return format(startOfISOWeek(parsed), 'yyyy-MM-dd')
  }
  const fallback = new Date(input)
  if (!Number.isNaN(fallback.getTime())) {
    return format(startOfISOWeek(fallback), 'yyyy-MM-dd')
  }
  return input
}

export default function ForecastPage({ navigate }: ForecastPageProps) {
  const { snapshot } = useDerivedSnapshot()
  const noAuth = useNoAuth()
  const baziSnapshot = snapshot?.bazi ?? null
  const anchorWeekStart = useMemo(() => format(startOfISOWeek(new Date()), 'yyyy-MM-dd'), [])
  const ziweiTimeline = snapshot?.ziwei?.weeklyTimeline ?? null

  const weeklyRange = useQuery(
    api.aiForecast.getWeeklyRange,
    !noAuth && baziSnapshot ? { startWeek: anchorWeekStart, weeks: DEFAULT_WEEKS } : 'skip',
  ) as WeeklyForecastCard[] | undefined

  const [selectedWeekHash, setSelectedWeekHash] = useState<string | null>(null)
  const attemptedWeeksRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!weeklyRange || weeklyRange.length === 0) return
    if (!selectedWeekHash || !weeklyRange.some((week) => week.weekHash === selectedWeekHash)) {
      setSelectedWeekHash(weeklyRange[0].weekHash)
    }
  }, [weeklyRange, selectedWeekHash])

  const selectedWeek = useMemo(() => {
    if (!weeklyRange || weeklyRange.length === 0) return null
    return weeklyRange.find((week) => week.weekHash === selectedWeekHash) ?? weeklyRange[0]
  }, [weeklyRange, selectedWeekHash])

  const taskDate = selectedWeek?.weekStart ?? null

  const tasksRaw = useQuery(
    api.daily.listByDate,
    !noAuth && taskDate ? { taskDate } : 'skip',
  ) as (DailyTaskRecord & { weekStart: string; weekEnd: string })[] | undefined

  const tasks = useMemo<DailyTaskRecord[] | undefined>(() => {
    if (!tasksRaw) return tasksRaw
    return tasksRaw.map(({ _id, taskText, done, provenance }) => ({ _id, taskText, done, provenance }))
  }, [tasksRaw])

  const generateWeekly = useAction(api.aiForecast.generateWeekly)
  const seedTasks = useMutation(api.daily.seedFromWeekly)
  const toggleTask = useMutation(api.daily.toggle)

  const [refreshingWeekKey, setRefreshingWeekKey] = useState<string | null>(null)
  const [generatingTasks, setGeneratingTasks] = useState(false)
  const selectedWeekKey = selectedWeek ? normalizeWeekKey(selectedWeek.weekStart) : null
  const refreshingSelectedWeek = selectedWeekKey ? refreshingWeekKey === selectedWeekKey : false

  const findZiWeiFocus = useCallback(
    (weekStart: string) => {
      if (!ziweiTimeline || ziweiTimeline.length === 0) return null
      const targetKey = normalizeWeekKey(weekStart)
      return ziweiTimeline.find((entry) => normalizeWeekKey(entry.weekOf) === targetKey) ?? null
    },
    [ziweiTimeline],
  )

  const handleRefreshWeek = useCallback(
    async (weekStart: string) => {
      if (!baziSnapshot) return
      const targetKey = normalizeWeekKey(weekStart)
      setRefreshingWeekKey(targetKey)
      try {
        const ziweiFocus = findZiWeiFocus(weekStart) ?? undefined
        await generateWeekly({ weekStart, derivedSnapshot: baziSnapshot, ziweiFocus, forceFresh: true })
      } catch (error) {
        console.warn('[forecast.refresh] failed', error)
      } finally {
        setRefreshingWeekKey((prev) => (prev === targetKey ? null : prev))
      }
    },
    [generateWeekly, baziSnapshot, findZiWeiFocus],
  )

  useEffect(() => {
    if (!selectedWeek || !baziSnapshot || noAuth) return
    if (selectedWeek.insights) return
    if (attemptedWeeksRef.current.has(selectedWeek.weekHash)) return

    const { weekHash, weekStart } = selectedWeek
    attemptedWeeksRef.current.add(weekHash)
    const targetKey = normalizeWeekKey(weekStart)
    setRefreshingWeekKey(targetKey)

    let cancelled = false
    const ziweiFocus = findZiWeiFocus(weekStart) ?? undefined

    ;(async () => {
      try {
        await generateWeekly({ weekStart, derivedSnapshot: baziSnapshot, ziweiFocus })
      } catch (error) {
        if (!cancelled) {
          console.warn('[forecast.autogen] weekly generation failed', error)
        }
      } finally {
        if (cancelled) return
        setRefreshingWeekKey((prev) => (prev === targetKey ? null : prev))
      }
    })()

    return () => {
      cancelled = true
    }
  }, [selectedWeek, baziSnapshot, noAuth, generateWeekly, findZiWeiFocus])

  const handleGenerateTasks = useCallback(async () => {
    if (!baziSnapshot || !selectedWeek || !selectedWeek.insights || !taskDate) return
    setGeneratingTasks(true)
    try {
      await seedTasks({
        taskDate,
        weekStart: selectedWeek.weekStart,
        weeklyInsights: selectedWeek.insights,
        derivedSnapshot: baziSnapshot,
        snapshotHash: snapshot?.snapshotHash ?? undefined,
        force: true,
      })
    } catch (error) {
      console.warn('[forecast.tasks] generation failed', error)
    } finally {
      setGeneratingTasks(false)
    }
  }, [seedTasks, baziSnapshot, selectedWeek, taskDate, snapshot?.snapshotHash])

  const handleToggleTask = useCallback(
    async (taskId: string) => {
      try {
        await toggleTask({ taskId: taskId as any })
      } catch (error) {
        console.warn('[forecast.tasks] toggle failed', error)
      }
    },
    [toggleTask],
  )

  const navigateTo = useCallback(
    (href: string) => {
      if (navigate) {
        navigate(href)
        return
      }
      const succeeded = pushPath(href, { state: {} })
      if (!succeeded) window.location.href = href
    },
    [navigate],
  )

  const weeklyLoading = !weeklyRange && !noAuth && !!baziSnapshot
  const tasksLoading = tasks === undefined && !noAuth && !!taskDate

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
      <Explainer storageKey="explainer:forecast:v2">
        Weekly Zi Wei tides set the rhythm; your daily tasks keep the beat. Move one week at a time, look up to three weeks
        ahead, and see exactly how BaZi strengths reinforce each action.
      </Explainer>

      {noAuth ? (
        <Card>
          <Card.Body>
            <p className="mb-4 text-sm">
              Forecasts and seeded tasks are available once you sign in. Return to onboarding to save your birth details and BaZi snapshot.
            </p>
            <Button variant="secondary" onClick={() => navigateTo('/onboarding')}>
              Complete Onboarding
            </Button>
          </Card.Body>
        </Card>
      ) : !baziSnapshot ? (
        <Card>
          <Card.Body>
            <p className="mb-4 text-sm">No derived snapshot yet. Please complete onboarding first.</p>
            <Button variant="secondary" onClick={() => navigateTo('/onboarding')}>
              Go to Onboarding
            </Button>
          </Card.Body>
        </Card>
      ) : (
        <>
          {weeklyRange ? (
            <ForecastTimeline
              weeks={weeklyRange}
              selectedWeekHash={selectedWeek?.weekHash ?? null}
              onSelectWeek={setSelectedWeekHash}
              onRefreshWeek={handleRefreshWeek}
              refreshing={refreshingSelectedWeek}
            />
          ) : weeklyLoading ? (
            <Card>
              <Card.Body>
                <p className="text-sm text-muted-foreground">Loading weekly forecasts…</p>
              </Card.Body>
            </Card>
          ) : null}

          <DailyTasksPanel
            taskDate={taskDate ?? null}
            tasks={tasks}
            loading={tasksLoading}
            generating={generatingTasks}
            onGenerate={selectedWeek?.insights ? handleGenerateTasks : undefined}
            onToggleTask={tasks && tasks.length > 0 ? handleToggleTask : undefined}
          />
        </>
      )}
    </div>
  )
}
