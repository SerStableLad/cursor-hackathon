# 02 — Design Tokens, Tailwind Mapping, and Fonts (TDD)

Source: `Docs/uiux.md §3–§5, §8`, `Docs/Architecture.md §2, §3, §10`

Goal: Single source of truth for Sage tokens exposed as CSS variables and mirrored in Tailwind theme. No hardcoded color/spacing/typography anywhere.

## Token Source & Contracts
- [x] Testcase: JSON tokens (uiux §4) load and validate against schema
  - Expect: required keys present; values valid hex/strings/arrays
- [x] Code: `app/styles/tokens.json` (copied from uiux §4) + schema validator
  - Note: implemented lightweight validator (no external deps) with strict typing.
- [x] Test: Unit test loads and validates tokens.json
- [x] Refactor: Add type-safe `loadTokens()` util
- [x] Test: Re-run

## CSS Variables
- [x] Testcase: CSS variables are emitted to `:root` and match tokens
  - Expect: `--sage-color-inkBlack === #1A1A1A`, etc.
- [x] Code: Generate `app/styles/tokens.css` (manual or build step) mapping:
  - `--sage-color-*`, `--sage-typography-*`, `--sage-space-*`, `--sage-radius-*`, `--sage-border-*`, `--sage-shadow-*`, `--sage-focus-ring`
- [x] Test: Assert CSS content contains the expected variables (jsdom)
- [x] Refactor: Add dark mode stubs (if future)
- [x] Test: Re-run

## Tailwind Theme Extension
- [x] Testcase: Tailwind utilities map to tokens
  - Expect: `text-sage-ink`, `bg-sage-parchment`, `shadow-sage-soft`, `focus-sage-ring`
- [x] Code: Tailwind v4 `@theme` mapping in `app/src/index.css` for colors/spacing/radius/shadow/fonts
- [x] Test: Assert `@theme` keys map to token CSS vars
- [x] Refactor: Add plugin utilities (overlay, panel) per `agent.md`
- [x] Test: Re-run

## Fonts
- [x] Testcase: Fonts load and apply to semantic elements
  - Expect: headings use `Cormorant Garamond`; body uses `Inter`
- [x] Code: Google Fonts links added in `app/index.html`; global CSS uses font tokens
- [x] Test: Verify CSS contains tokenized font-family assignments for body and headings
- [x] Refactor: Fallback stacks defined
- [x] Test: Re-run

## Accessibility Tokens
- [x] Testcase: Contrast checks pass for token pairs used by body text and large text
  - Expect: >= 4.5:1 body; >= 3:1 large text
- [x] Code: Add contrast test util over color tokens
- [x] Test: Programmatic check of common pairs (inkBlack on agedParchment, etc.)
- [x] Refactor: Document do/don't token combinations (covered in `Docs/uiux.md §3.1`)
- [x] Test: Re-run

## Deliverables
- [x] `app/styles/tokens.json` + validator (`app/src/lib/tokens.ts`)
- [x] `app/styles/tokens.css` exported to `:root`
- [x] Tailwind theme mapping for color/space/radius/shadow
- [x] Font integration and verification tests
- [x] Accessibility contrast tests
