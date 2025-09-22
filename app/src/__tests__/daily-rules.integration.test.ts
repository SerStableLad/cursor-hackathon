import { describe, it, expect } from 'vitest'
import { createCtx } from './convex-harness'
import { getOrCreatePlanImpl, seedTasksImpl } from '../../convex/daily'
import { generate } from '../lib/rules/daily'

describe('daily rules integrate with Convex persistence', () => {
  it('upserts plan and seeds items', async () => {
    const ctx = createCtx('user-1')
    const planId = await getOrCreatePlanImpl(ctx as any, { taskDate: '2025-09-01' })
    const rules = generate({ derivedSnapshot: {} as any, weekTag: '2025-W36' })
    await seedTasksImpl(ctx as any, { planId, taskDate: '2025-09-01', tasks: rules.tasks })
    const items = await ctx.db.query('dailyTaskItems').withIndex('by_plan', (q:any)=>q.eq('planId', planId)).collect()
    expect(items.length).toBeGreaterThanOrEqual(3)
  })
})
