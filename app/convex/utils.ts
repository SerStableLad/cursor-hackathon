import { FENG_SHUI_ELEMENTS } from "../src/lib/fengshui/constants";
import type { Telemetry } from "../src/lib/ai/telemetry";

export const ELEMENT_EMOJIS = FENG_SHUI_ELEMENTS;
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

export function hash(input: string): string {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return `${h >>> 0}`;
}

export function createTelemetryEmitter(
  emit: (name: string, data: Record<string, unknown>) => void,
  base: Record<string, unknown> = {},
): Telemetry {
  return {
    event: (name, data) => {
      emit(name, { ...base, ...(data ?? {}) });
    },
  };
}
