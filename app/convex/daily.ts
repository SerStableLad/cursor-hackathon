import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireUserId } from './authHelpers'
import { hash, normalizeDate } from './utils'
import { ForecastInsights, type CategoryInsight } from '../src/lib/zod-schemas/forecast'
import type { DerivedSnapshot } from '../src/lib/zod-schemas/derived'

type SeedDailyTasksArgs = {
  taskDate: string
  weekStart: string
  weeklyInsights: unknown
  derivedSnapshot?: DerivedSnapshot | null
  snapshotHash?: string | null
  force?: boolean
}

type DailyTaskDoc = {
  _id: string
  userId: string
  taskDate: string
  weekStart: string
  weekEnd: string
  weekHash: string
  taskText: string
  source: string
  provenance: { bazi: string[]; ziwei: string[] }
  snapshotHash?: string | null
  done: boolean
  sortOrder: number
  createdAt: number
  updatedAt: number
}

const DAY_MS = 24 * 60 * 60 * 1000

function computeWeekRange(weekStart: string) {
  const parsed = new Date(`${weekStart}T00:00:00.000Z`)
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid weekStart: ${weekStart}`)
  }
  const normalizedStart = normalizeDate(parsed)
  const end = new Date(parsed.getTime() + 6 * DAY_MS)
  const normalizedEnd = normalizeDate(end)
  return { weekStart: normalizedStart, weekEnd: normalizedEnd }
}

async function ensureUser(ctx: any, clerkId: string) {
  const existing = await ctx.db
    .query('users')
    .withIndex('by_clerkId', (q: any) => q.eq('clerkId', clerkId))
    .unique()

  if (existing) return existing

  const id = await ctx.db.insert('users', { clerkId })
  const user = await ctx.db.get(id)
  if (!user) throw new Error('Failed to create user')
  return user
}

function humanizeCategory(category: string): string {
  const spaced = String(category)
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .trim()
  if (spaced.length === 0) return 'Focus'
  return spaced.replace(/^[a-z]/, (ch) => ch.toUpperCase())
}

function buildBaziProvenance(snapshot: DerivedSnapshot | null | undefined): string[] {
  if (!snapshot || typeof snapshot !== 'object') return []
  const lines = new Set<string>()
  const { dayMaster, imbalanceSummary, nameAnalysis } = snapshot as Record<string, any>

  if (typeof dayMaster === 'string' && dayMaster.trim().length > 0) {
    lines.add(`Day Master ${dayMaster.trim()}`)
  }

  const dominant = Array.isArray(imbalanceSummary?.dominant) ? imbalanceSummary.dominant : []
  if (dominant.length > 0) {
    lines.add(`Dominant elements: ${dominant.join(', ')}`)
  }

  const lacking = Array.isArray(imbalanceSummary?.lacking) ? imbalanceSummary.lacking : []
  if (lacking.length > 0) {
    lines.add(`Strengthen: ${lacking.join(', ')}`)
  }

  const grids = nameAnalysis?.elementFromGrids
  if (grids && typeof grids === 'object') {
    const entries = Object.entries(grids)
      .filter(([, value]) => typeof value === 'number' && Number.isFinite(value) && value > 0)
      .sort((a, b) => (Number(b[1]) || 0) - (Number(a[1]) || 0))
      .slice(0, 2)
    if (entries.length > 0) {
      lines.add(`Name support: ${entries.map(([element]) => element).join(', ')}`)
    }
  }

  return Array.from(lines)
}

function buildZiWeiProvenance(category: CategoryInsight): string[] {
  const lines: string[] = []
  const label = humanizeCategory(category.category)
  const summary = (category.summary ?? '').trim()
  if (summary.length > 0) {
    lines.push(`${label} — ${summary}`)
  }

  const action = (category.dos?.[0] ?? category.opportunities?.[0] ?? '').trim()
  if (action.length > 0) {
    lines.push(`Action: ${action}`)
  }

  const notableEvent = (category.events ?? []).find((event) => typeof event?.event === 'string' && Number.isFinite(event?.chance))
  if (notableEvent) {
    lines.push(`Event: ${notableEvent.event} (${notableEvent.chance}%)`)
  }

  return Array.from(new Set(lines))
}

function buildTaskText(category: CategoryInsight, index: number): string {
  const label = humanizeCategory(category.category)
  const primary = (category.dos?.[0] ?? category.opportunities?.[0] ?? '').trim()
  if (primary.length > 0) {
    return `${label}: ${primary}`
  }
  const summary = (category.summary ?? '').trim()
  if (summary.length > 0) {
    return `${label}: ${summary}`
  }
  return `${label}: Integrate weekly focus ${index + 1}`
}

function buildSeededTasks(
  categories: CategoryInsight[],
  weekHash: string,
  baziProvenance: string[],
) {
  const seeded = categories.map((category, index) => {
    const taskText = buildTaskText(category, index)
    const ziwei = buildZiWeiProvenance(category)
    const provenance = {
      bazi: baziProvenance,
      ziwei,
    }
    const sortKey = Number.parseInt(hash(`${weekHash}|${category.category}|${index}|${taskText}`), 10) || 0
    return { taskText, provenance, sortKey, fallbackIndex: index }
  })

  seeded.sort((a, b) => (a.sortKey === b.sortKey ? a.fallbackIndex - b.fallbackIndex : a.sortKey - b.sortKey))
  return seeded.map((entry, idx) => ({
    taskText: entry.taskText,
    provenance: entry.provenance,
    sortOrder: idx,
  }))
}

async function loadTasksForDate(ctx: any, userId: string, taskDate: string): Promise<DailyTaskDoc[]> {
  const docs = await ctx.db
    .query('dailyTasks')
    .withIndex('by_user_date', (q: any) => q.eq('userId', userId).eq('taskDate', taskDate))
    .collect()

  return docs
    .slice()
    .sort((a: any, b: any) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
}

export async function executeSeedFromWeekly(ctx: any, args: SeedDailyTasksArgs) {
  const clerkId = await requireUserId(ctx)
  const user = await ensureUser(ctx, clerkId)

  const normalizedTaskDate = normalizeDate(args.taskDate)
  const { weekStart, weekEnd } = computeWeekRange(args.weekStart)
  const weekHash = hash(`${weekStart}|${weekEnd}`)

  const existing = await ctx.db
    .query('dailyTasks')
    .withIndex('by_user_date', (q: any) => q.eq('userId', user._id).eq('taskDate', normalizedTaskDate))
    .collect()

  const hasSameWeek = existing.some((doc: any) => doc.weekHash === weekHash)
  if (existing.length > 0 && !args.force && hasSameWeek) {
    return existing
      .slice()
      .sort((a: any, b: any) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
  }

  if (existing.length > 0 && (args.force || !hasSameWeek)) {
    for (const doc of existing) {
      await ctx.db.delete(doc._id)
    }
  }

  let parsedInsights: ReturnType<typeof ForecastInsights.parse>
  try {
    parsedInsights = ForecastInsights.parse(args.weeklyInsights)
  } catch (error) {
    throw new Error(`Invalid weekly insights payload: ${error instanceof Error ? error.message : String(error)}`)
  }

  const baziProvenance = buildBaziProvenance(args.derivedSnapshot ?? null)
  const seeded = buildSeededTasks(parsedInsights.categories, weekHash, baziProvenance)
  const now = Date.now()

  for (const entry of seeded) {
    await ctx.db.insert('dailyTasks', {
      userId: user._id,
      taskDate: normalizedTaskDate,
      weekStart,
      weekEnd,
      weekHash,
      taskText: entry.taskText,
      source: 'weeklySeed',
      provenance: entry.provenance,
      snapshotHash: args.snapshotHash ?? null,
      done: false,
      sortOrder: entry.sortOrder,
      createdAt: now,
      updatedAt: now,
    })
  }

  return await loadTasksForDate(ctx, user._id, normalizedTaskDate)
}

export const seedFromWeekly = mutation({
  args: {
    taskDate: v.string(),
    weekStart: v.string(),
    weeklyInsights: v.any(),
    derivedSnapshot: v.optional(v.any()),
    snapshotHash: v.optional(v.string()),
    force: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    return await executeSeedFromWeekly(ctx as any, args as SeedDailyTasksArgs)
  },
})

export const listByDate = query({
  args: {
    taskDate: v.string(),
  },
  handler: async (ctx, args) => {
    const clerkId = await requireUserId(ctx)
    const user = await ensureUser(ctx, clerkId)
    const normalizedTaskDate = normalizeDate(args.taskDate)
    return await loadTasksForDate(ctx, user._id, normalizedTaskDate)
  },
})

export async function executeToggle(ctx: any, taskId: string) {
  const clerkId = await requireUserId(ctx)
  const user = await ensureUser(ctx, clerkId)
  const doc = await ctx.db.get(taskId)
  if (!doc || doc.userId !== user._id) {
    throw new Error('Task not found')
  }
  const now = Date.now()
  await ctx.db.patch(taskId, { done: !doc.done, updatedAt: now })
  return await ctx.db.get(taskId)
}

export const toggle = mutation({
  args: {
    taskId: v.id('dailyTasks'),
  },
  handler: async (ctx, args) => {
    return await executeToggle(ctx as any, args.taskId as string)
  },
})

export async function executeReorder(ctx: any, orderedTaskIds: string[]) {
  if (orderedTaskIds.length === 0) return []
  const clerkId = await requireUserId(ctx)
  const user = await ensureUser(ctx, clerkId)
  const docs = await Promise.all(orderedTaskIds.map((id) => ctx.db.get(id)))
  const firstDoc = docs[0]
  if (!firstDoc) {
    throw new Error('Tasks not found')
  }
  for (const doc of docs) {
    if (!doc || doc.userId !== user._id) {
      throw new Error('Access denied')
    }
  }
  const now = Date.now()
  for (let i = 0; i < orderedTaskIds.length; i++) {
    await ctx.db.patch(orderedTaskIds[i], { sortOrder: i, updatedAt: now })
  }
  const normalizedTaskDate = normalizeDate(firstDoc.taskDate)
  return await loadTasksForDate(ctx, user._id, normalizedTaskDate)
}

export const reorder = mutation({
  args: {
    orderedTaskIds: v.array(v.id('dailyTasks')),
  },
  handler: async (ctx, args) => {
    return await executeReorder(ctx as any, args.orderedTaskIds as string[])
  },
})
