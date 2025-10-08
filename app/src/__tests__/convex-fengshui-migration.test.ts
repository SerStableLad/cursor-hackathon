import { describe, expect, it } from 'vitest';
import { createCtx } from './convex-harness';
import { backfillLegacyFengshui } from '../../convex/migrations/fengshui';

describe('backfillLegacyFengshui', () => {
  it('backfills legacy fengshuiRecos documents into normalized tables', async () => {
    const ctx = createCtx('user_42');
    const userId = await ctx.db.insert('users', { clerkId: 'user_42' });

    await ctx.db.insert('fengshuiRecos', {
      userId,
      areasKey: 'bedroom|living',
      generatedAt: 1710000000000,
      areas: [
        { area: 'bedroom', direction: 'north-east', label: 'Master Bedroom' },
        { area: 'living', direction: 'south', label: 'Family lounge' },
      ],
      recommendations: [
        { area: 'bedroom', action: 'Add warm lamp', rationale: 'Fire supports wood', element: 'fire', priority: 2 },
        { area: 'bedroom', action: 'Keep clutter low', rationale: 'Metal controls wood', element: '🌬️', priority: 1 },
        { area: 'living', action: 'Open windows daily', rationale: 'Flow fresh qi', priority: 3 },
      ],
    });

    const summary = await backfillLegacyFengshui(ctx as any);
    expect(summary).toMatchObject({ processed: 1, migratedAreas: 2, migratedRecommendations: 3, skipped: 0 });

    const areas = await ctx.db
      .query('fengshuiAreas')
      .withIndex('by_user', (q: any) => q.eq('userId', userId))
      .collect();
    expect(areas).toHaveLength(2);

    const bedroom = areas.find((a: any) => a.area === 'bedroom');
    const living = areas.find((a: any) => a.area === 'living');
    expect(bedroom?.direction).toBe('northEast');
    expect(bedroom?.label).toBe('Master Bedroom');
    expect(bedroom?.areasKey).toBe('bedroom|living');
    expect(bedroom?.updatedAt).toBe(1710000000000);

    expect(living?.direction).toBe('south');
    expect(living?.label).toBe('Family lounge');
    expect(living?.areasKey).toBe('bedroom|living');

    const bedroomRecos = await ctx.db
      .query('fengshuiRecommendations')
      .withIndex('by_area', (q: any) => q.eq('areaId', bedroom?._id))
      .order('asc')
      .collect();
    expect(bedroomRecos.map((r: any) => r.priority)).toEqual([1, 2]);
    expect(bedroomRecos[0].action).toBe('Keep clutter low');
    expect(bedroomRecos[0].explainer).toBe('Metal controls wood');
    expect(bedroomRecos[0].element).toBe('🌬️');
    expect(bedroomRecos[0].areasKey).toBe('bedroom|living');
    expect(bedroomRecos[0].createdAt).toBe(1710000000000);
    expect(bedroomRecos[1].element).toBe('🔥');

    const livingRecos = await ctx.db
      .query('fengshuiRecommendations')
      .withIndex('by_area', (q: any) => q.eq('areaId', living?._id))
      .collect();
    expect(livingRecos).toHaveLength(1);
    expect(livingRecos[0].priority).toBe(3);
    expect(livingRecos[0].element).toBeUndefined();
  });
});
