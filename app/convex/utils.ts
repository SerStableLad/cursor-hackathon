export const ELEMENT_EMOJIS = ["🔥", "🌊", "🌬️", "🌍", "🪵"] as const;
export type ElementEmoji = (typeof ELEMENT_EMOJIS)[number];

export function isValidElementEmoji(e: string): e is ElementEmoji {
  return (ELEMENT_EMOJIS as readonly string[]).includes(e);
}

export function normalizeDate(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input;
  const y = d.getUTCFullYear();
  const m = `${d.getUTCMonth() + 1}`.padStart(2, "0");
  const day = `${d.getUTCDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Deterministic sort orders: simple increasing integers, spaced by 1
export function sortOrdersFor(ids: readonly string[]): number[] {
  return ids.map((_, i) => i);
}

