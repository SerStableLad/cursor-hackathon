import { describe, expect, test } from "vitest";
import { contrastRatio } from "./contrast";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore - ensured by tsconfig resolveJsonModule
import tokens from "../../styles/tokens.json" assert { type: "json" };

describe("Accessibility contrast checks (AA)", () => {
  test("inkBlack on agedParchment meets 4.5:1 for body text", () => {
    const ratio = contrastRatio(tokens.color.inkBlack, tokens.color.agedParchment);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  test("cinnabarRed on agedParchment is not suitable for body text (likely < 4.5)", () => {
    const ratio = contrastRatio(tokens.color.cinnabarRed, tokens.color.agedParchment);
    // We expect this to be less than 4.5 per uiux guidance
    expect(ratio).toBeLessThan(4.5);
  });
});

