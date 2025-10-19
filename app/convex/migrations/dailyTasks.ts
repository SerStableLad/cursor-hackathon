import { normalizeDate, hash } from '../utils'

const DAY_MS = 24 * 60 * 60 * 1000

type MigrationCtx = {
  db: {
    query(table: string): any
    insert(table: string, doc: Record<string, any>): Promise<string>
    patch(id: string, update: Record<string, any>): Promise<void>
    delete(id: string): Promise<void>
  }
  log?: {
    info?: (message: string, meta?: Record<string, any>) => void
    warn?: (message: string, meta?: Record<string, any>) => void
    error?: (message: string, meta?: Record<string, any>) => void
  } | ((message: string, meta?: Record<string, any>) => void)
}

type LegacyPlan = {
  _id: string
  userId: string
  taskDate: string
  createdAt?: number
}

type LegacyTask = {
  _id: string
  planId: string
  userId: string
  taskDate: string
  text: string
  done?: boolean
  skipped?: boolean
  sortOrder?: number
  createdAt?: number
  updatedAt?: number
}

type MigrationSummary = {
  processedPlans: number
  migratedTasks: number
  skippedPlans: number
}

function isoWeekRange(taskDate: string) {
  const base = new Date(`${taskDate}T00:00:00.000Z`)
  if (Number.isNaN(base.getTime())) {
    throw new Error(`Invalid taskDate: ${taskDate}`)
  }
  const day = base.getUTCDay() // 0 (Sun) - 6 (Sat)
  const offset = day === 0 ? -6 : 1 - day // ISO week starts Monday
  const monday = new Date(base.getTime() + offset * DAY_MS)
  const sunday = new Date(monday.getTime() + 6 * DAY_MS)
  return { weekStart: normalizeDate(monday), weekEnd: normalizeDate(sunday) }
}

function emit(ctx: MigrationCtx, level: 'info' | 'warn' | 'error', message: string, meta?: Record<string, any>) {
  if (!ctx.log) return
  if (typeof ctx.log === 'function') {
    ctx.log(message, { level, ...(meta ?? {}) })
    return
  }
  const logger = ctx.log[level]
  if (logger) logger(message, meta)
}

export async function backfillLegacyDailyPlans(ctx: MigrationCtx): Promise<MigrationSummary> {
  const summary: MigrationSummary = {
    processedPlans: 0,
    migratedTasks: 0,
    skippedPlans: 0,
  }

  const plans: LegacyPlan[] = await ctx.db.query('dailyPlans').take(100_000)

  for (const plan of plans) {
    summary.processedPlans += 1
    try {
      await migrateSinglePlan(ctx, plan, summary)
    } catch (error) {
      summary.skippedPlans += 1
      emit(ctx, 'warn', 'migration.dailyTasks.skip', {
        planId: plan._id,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  return summary
}

async function migrateSinglePlan(ctx: MigrationCtx, plan: LegacyPlan, summary: MigrationSummary) {
  const { weekStart, weekEnd } = isoWeekRange(plan.taskDate)
  const weekHash = hash(`${weekStart}|${weekEnd}`)
  const normalizedDate = normalizeDate(plan.taskDate)
  const tasks: LegacyTask[] = await ctx.db
    .query('dailyTaskItems')
    .withIndex('by_plan', (q: any) => q.eq('planId', plan._id))
    .collect()

  const ordered = tasks
    .slice()
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))

  const timestamp = plan.createdAt ?? tasks[0]?.createdAt ?? Date.now()

  for (let i = 0; i < ordered.length; i++) {
    const item = ordered[i]
    const text = (item.text ?? '').trim()
    if (!text) continue

    await ctx.db.insert('dailyTasks', {
      userId: plan.userId,
      taskDate: normalizedDate,
      weekStart,
      weekEnd,
      weekHash,
      taskText: text,
      source: 'legacy',
      provenance: { bazi: [], ziwei: [] },
      snapshotHash: null,
      done: Boolean(item.done),
      sortOrder: i,
      createdAt: item.createdAt ?? timestamp,
      updatedAt: item.updatedAt ?? timestamp,
    })
    summary.migratedTasks += 1
  }
}
