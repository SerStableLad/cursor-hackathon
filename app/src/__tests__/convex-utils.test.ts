import { describe, it, expect } from 'vitest';
import { ELEMENT_EMOJIS, isValidElementEmoji, normalizeDate, sortOrdersFor } from '../../convex/utils';

describe('convex utils', () => {
  it('validates element emojis', () => {
    for (const e of ELEMENT_EMOJIS) {
      expect(isValidElementEmoji(e)).toBe(true);
    }
    expect(isValidElementEmoji('❌')).toBe(false);
  });

  it('normalizes dates to YYYY-MM-DD (UTC)', () => {
    const d = new Date(Date.UTC(2024, 0, 2, 15, 30, 0)); // Jan 2, 2024
    expect(normalizeDate(d)).toBe('2024-01-02');
    expect(normalizeDate('2024-02-03T23:59:59.999Z')).toBe('2024-02-03');
  });

  it('computes deterministic sort order', () => {
    const ids = ['a', 'b', 'c'];
    const orders = sortOrdersFor(ids);
    expect(orders).toEqual([0, 1, 2]);
    const ids2 = ['c', 'a'];
    expect(sortOrdersFor(ids2)).toEqual([0, 1]);
  });
});

