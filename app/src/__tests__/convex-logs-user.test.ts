import { describe, it, expect } from 'vitest';
import { createCtx } from './convex-harness';
import { upsertImpl } from '../../convex/logs';
import { setExplainerDismissedImpl } from '../../convex/user';

describe('logs and user preferences', () => {
  it('logs.upsert is unique per (user, date)', async () => {
    const ctx = createCtx('user_1');
    const d = '2025-02-01';
    const id1 = await upsertImpl(ctx as any, { date: d, dailyReflection: 'a' });
    const id2 = await upsertImpl(ctx as any, { date: d, dailyReflection: 'b' });
    expect(id1).toBe(id2);
  });

  it('user.setExplainerDismissed merges into preferences', async () => {
    const ctx = createCtx('user_2');
    const id = await setExplainerDismissedImpl(ctx as any, { key: 'onboarding' });
    // set again with different key
    await setExplainerDismissedImpl(ctx as any, { key: 'dashboard' });
    // Read back the user document
    const userDoc = await ctx.db.query('users').withIndex('by_clerkId', (q:any) => q.eq('clerkId', 'user_2')).unique();
    expect(userDoc?._id).toBe(id);
    expect(userDoc?.preferences?.explainersDismissed?.onboarding).toBe(true);
    expect(userDoc?.preferences?.explainersDismissed?.dashboard).toBe(true);
  });
});

