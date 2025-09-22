import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Read CSS directly from the filesystem for deterministic assertions
const tokensCss = readFileSync(resolve("styles/tokens.css"), "utf8");
const indexCss = readFileSync(resolve("src/index.css"), "utf8");

describe("CSS variables emitted to :root", () => {
  test("color variables match tokens", () => {
    expect(tokensCss).toContain("--sage-color-inkBlack: #1A1A1A;");
    expect(tokensCss).toContain("--sage-color-agedParchment: #F5F1E9;");
    expect(tokensCss).toContain("--sage-color-cinnabarRed: #C94F3C;");
  });

  test("typography variables exist", () => {
    expect(tokensCss).toContain("--sage-typography-heading: Cormorant Garamond, serif;");
    expect(tokensCss).toContain(
      "--sage-typography-body: Inter, Source Sans Pro, system-ui, sans-serif;",
    );
  });
});

describe("Tailwind theme mappings", () => {
  test("color theme keys map to CSS vars", () => {
    expect(tokensCss).toContain("--color-sage-ink: var(--sage-color-inkBlack)");
    expect(tokensCss).toContain(
      "--color-sage-parchment: var(--sage-color-agedParchment)",
    );
  });

  test("shadow and radius map to tokens", () => {
    expect(tokensCss).toContain("--shadow-sage-soft: var(--sage-shadow-soft)");
    expect(tokensCss).toContain("--radius-sage-sm: var(--sage-radius-sm)");
  });
});

describe("Global font application", () => {
  test("body and headings use tokenized fonts", () => {
    expect(tokensCss).toContain("body {\n  color: var(--sage-color-inkBlack);");
    expect(tokensCss).toContain("font-family: var(--sage-typography-body);");
    expect(tokensCss).toContain("blockquote {");
    expect(tokensCss).toContain("font-family: var(--sage-typography-heading);");
  });
});

describe("Index CSS delegates to tokens.css", () => {
  test("index.css imports tokens.css and contains no theme mapping", () => {
    expect(indexCss).toContain('@import "../styles/tokens.css";');
    expect(indexCss).not.toContain("@theme {");
  });
});
