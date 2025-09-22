import { describe, it, expect } from 'vitest';
import { createCtx } from './convex-harness';
import { getOrCreatePlanImpl, seedTasksImpl, listTasksImpl, toggleTaskImpl, reorderTasksImpl } from '../../convex/daily';

function sampleTasks() {
  return [
    { text: 'Task A', elementEmoji: '🔥', minutes: 10 },
    { text: 'Task B', elementEmoji: '🌊', minutes: 5 },
    { text: 'Task C', elementEmoji: '🪵', minutes: 8 },
  ];
}

describe('daily functions', () => {
  it('getOrCreatePlan is idempotent per (user, date)', async () => {
    const ctx = createCtx('user_1');
    const date = '2025-01-02';
    const p1 = await getOrCreatePlanImpl(ctx as any, { taskDate: date });
    const p2 = await getOrCreatePlanImpl(ctx as any, { taskDate: date });
    expect(p1).toBe(p2);
  });

  it('prevents cross-user access to listTasks', async () => {
    const ctx1 = createCtx('user_1');
    const date = '2025-01-03';
    const planId = await getOrCreatePlanImpl(ctx1 as any, { taskDate: date });
    await seedTasksImpl(ctx1 as any, { planId, taskDate: date, tasks: sampleTasks() });

    const ctx2 = createCtx('user_2');
    await expect(listTasksImpl(ctx2 as any, { planId })).rejects.toThrow();
  });

  it('seedTasks enforces 3–5 bounds and sets sortOrder', async () => {
    const ctx = createCtx('user_1');
    const date = '2025-01-04';
    const planId = await getOrCreatePlanImpl(ctx as any, { taskDate: date });

    await expect(
      seedTasksImpl(ctx as any, { planId, taskDate: date, tasks: [{ text: 'x', elementEmoji: '🔥', minutes: 1 }] })
    ).rejects.toThrow();

    await seedTasksImpl(ctx as any, { planId, taskDate: date, tasks: sampleTasks() });
    const items = await listTasksImpl(ctx as any, { planId });
    expect(items.length).toBe(3);
    expect(items.map((i: any) => i.sortOrder)).toEqual([0, 1, 2]);
  });

  it('toggleTask flips done/skipped with mutual exclusivity', async () => {
    const ctx = createCtx('user_1');
    const date = '2025-01-05';
    const planId = await getOrCreatePlanImpl(ctx as any, { taskDate: date });
    await seedTasksImpl(ctx as any, { planId, taskDate: date, tasks: sampleTasks() });
    const list = await listTasksImpl(ctx as any, { planId });
    const first = list[0];

    await toggleTaskImpl(ctx as any, { itemId: first._id, field: 'done' });
    const afterDone = await listTasksImpl(ctx as any, { planId });
    expect(afterDone[0].done).toBe(true);
    expect(afterDone[0].skipped).toBe(false);

    await toggleTaskImpl(ctx as any, { itemId: first._id, field: 'skipped' });
    const afterSkip = await listTasksImpl(ctx as any, { planId });
    expect(afterSkip[0].skipped).toBe(true);
    expect(afterSkip[0].done).toBe(false);
  });

  it('reorderTasks maintains stable ordering', async () => {
    const ctx = createCtx('user_1');
    const date = '2025-01-06';
    const planId = await getOrCreatePlanImpl(ctx as any, { taskDate: date });
    await seedTasksImpl(ctx as any, { planId, taskDate: date, tasks: sampleTasks() });
    const list = await listTasksImpl(ctx as any, { planId });
    const reversed = [...list].reverse();
    await reorderTasksImpl(ctx as any, { planId, orderedItemIds: reversed.map((i: any) => i._id) });
    const after = await listTasksImpl(ctx as any, { planId });
    expect(after.map((i: any) => i._id)).toEqual(reversed.map((i: any) => i._id));
    expect(after.map((i: any) => i.sortOrder)).toEqual([0, 1, 2]);
  });
});

