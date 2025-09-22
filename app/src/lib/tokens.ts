// Import JSON tokens via Vite + TS (requires resolveJsonModule)
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore - ensured by tsconfig resolveJsonModule
import rawTokens from "../../styles/tokens.json" assert { type: "json" };

export type Tokens = {
  color: {
    inkBlack: string;
    agedParchment: string;
    riceWhite: string;
    jadeGreen: string;
    stoneGray: string;
    cinnabarRed: string;
    imperialGold: string;
  };
  typography: { heading: string; body: string };
  space: number[];
  radius: { sm: number };
  border: { default: string; emphasis: string };
  shadow: { soft: string };
  focus: { ring: string };
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

export function validateTokens(obj: unknown): obj is Tokens {
  if (!isRecord(obj)) return false;
  const color = obj.color;
  const typography = obj.typography;
  const space = obj.space;
  const radius = obj.radius;
  const border = obj.border;
  const shadow = obj.shadow;
  const focus = obj.focus;
  const hasColors =
    isRecord(color) &&
    [
      "inkBlack",
      "agedParchment",
      "riceWhite",
      "jadeGreen",
      "stoneGray",
      "cinnabarRed",
      "imperialGold",
    ].every((k) => typeof (color as any)[k] === "string");
  const hasTypography =
    isRecord(typography) &&
    typeof typography.heading === "string" &&
    typeof typography.body === "string";
  const hasSpace = Array.isArray(space) && space.every((n) => Number.isFinite(n));
  const hasRadius = isRecord(radius) && typeof radius.sm === "number";
  const hasBorder =
    isRecord(border) && typeof border.default === "string" && typeof border.emphasis === "string";
  const hasShadow = isRecord(shadow) && typeof shadow.soft === "string";
  const hasFocus = isRecord(focus) && typeof focus.ring === "string";
  return hasColors && hasTypography && hasSpace && hasRadius && hasBorder && hasShadow && hasFocus;
}

export function loadTokens(): Tokens {
  if (!validateTokens(rawTokens)) {
    throw new Error("Design tokens validation failed");
  }
  return rawTokens;
}
