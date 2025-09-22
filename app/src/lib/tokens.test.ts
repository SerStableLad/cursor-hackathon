import { describe, expect, test } from "vitest";
import { validateTokens, loadTokens } from "./tokens";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore - ensured by tsconfig resolveJsonModule
import tokensJson from "../../styles/tokens.json" assert { type: "json" };

describe("Design Tokens Schema", () => {
  test("tokens.json matches validator", () => {
    expect(validateTokens(tokensJson)).toBe(true);
  });

  test("loadTokens returns typed tokens", () => {
    const t = loadTokens();
    expect(t.color.inkBlack).toBe("#1A1A1A");
    expect(Array.isArray(t.space)).toBe(true);
    expect(t.space).toContain(24);
    expect(t.typography.heading).toMatch(/Cormorant Garamond/);
  });
});
