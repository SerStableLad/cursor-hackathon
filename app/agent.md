# Consolidated Development Protocol

This guide provides the mandatory rules and best practices for all
development work. Adherence to these guidelines is critical for
maintaining code quality, consistency, and a cohesive user experience.

------------------------------------------------------------------------

## 1. Core Principles & Planning

-   **Analyze the Task**: Before starting, list all relevant constraints
    and rules for the given task.\
-   **Ask First**: If any part of the task is unclear, prompt the user
    for clarification before taking action.\
-   **Deconstruct & Plan**: Break down complex problems into smaller,
    manageable steps. For multi-step tasks, create a complete plan
    before execution and validate it.\
-   **Always Use Design Tokens**: Never use hardcoded values for
    styling. All UI must rely on the centralized design token system
    defined in `uiux.md`.\
-   **Follow Architecture**: Stick closely to the architecture defined
    in `architecture.md`. Favor modular code over monoliths.\
-   **Keep Documentation Updated**: When adding or changing features,
    components, or patterns, update the relevant documentation
    immediately.

------------------------------------------------------------------------

## 2. Design System & UI Implementation

All design rules and UI patterns are documented in **`uiux.md`**. This
includes:\
- **Design Philosophy** (clarity, consistency, accessibility)\
- **Spacing & Layout** (8pt grid, tokenized spacing)\
- **Colors & Theming** (brand, semantic, theme-adaptive)\
- **Typography** (headings, body text, font tokens)\
- **Sizing & Iconography** (tokens for icons, avatars)\
- **Border Radius, Elevation, Shadow**\
- **Component Guidelines** (buttons, dialogs, tap targets, etc.)

➡️ **Rule**: Always reference `uiux.md` for design specifications. Do
not hardcode styles or deviate from established tokens/patterns.

### Styling & Tokens Policy
- No inline styles in application code. All design properties must be implemented via CSS variables and utilities from `styles/tokens.css` (or Tailwind classes mapped to those variables).
- If a utility is missing, add a small, composable class in `styles/tokens.css` that maps directly to existing `--sage-*` variables (spacing, radius, shadow, overlay, etc.). Do not introduce hardcoded hex/rgb/px values.
- Common utilities:
  - `overlay-sage` for full-screen centered overlays
  - `bg-sage-scrim` for dimming scrims
  - `panel-sage` for modal panels (padding, radius, max-width)
  - `shadow-sage-soft`, `bg-sage-white`, `text-sage-ink`, `focus-sage-ring`

------------------------------------------------------------------------

## 3. Code Quality & Refactoring

-   **Simplicity is Key**: Prefer clean, minimal solutions. Do not
    over-engineer.\
-   **Stay Focused**: Implement only changes explicitly requested or
    directly related to the task.\
-   **No Duplication**: Reuse existing functionality; extend or improve
    instead of reinventing.\
-   **Use Existing Patterns**: When fixing bugs, follow existing
    patterns. If introducing a new pattern, remove the old one fully.\
-   **Strict Typing**: Never use `any`. All types must follow
    definitions in `data-models.md`.\
-   **File Size**: No single file should exceed 500 lines.

------------------------------------------------------------------------

## 4. Test-Driven Development (TDD)

-   **Workflow**:
    1.  Write test cases for the story/task.\
    2.  Write the minimum code to pass tests.\
    3.  Run tests → refactor → run again.\
    4.  A task is complete only when all tests pass.\
-   **Test Directory**: Store all test files in `test/`.\
-   **Naming**: Use clear, descriptive names (e.g., `user.unit.test.ts`,
    `auth.integration.test.ts`).

### Timeouts (Mandatory)
-   Every test must have a timeout. Do not rely on infinite/default waits.
-   Defaults by type (override only with justification):
    -   Unit: 2s
    -   Integration: 10s
    -   E2E (Playwright): 30s per test, 60s per expect step
-   Prefer fake timers and dependency isolation over long timeouts.
-   Ensure network/file I/O is mocked in unit tests; avoid flakiness.
-   Example (Vitest):
    ```ts
    import { describe, it, expect } from 'vitest';
    describe('feature', () => {
      it('works fast', { timeout: 2000 }, async () => {
        // ...
      });
    });
    ```
-   Example (Playwright):
    ```ts
    import { test, expect } from '@playwright/test';
    test.setTimeout(30_000);
    test('page loads', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByRole('heading')).toBeVisible({ timeout: 60_000 });
    });
    ```

------------------------------------------------------------------------

## 5. Project & Environment Management

-   **Dependencies**: Get confirmation before adding any new package not
    already in the stack.\
-   **Security**: Apply rate-limiting to all APIs.\
-   **Git Hygiene**: Ensure `.gitignore` is configured and sensitive
    files (`.env`, credentials, etc.) are excluded from version control.

------------------------------------------------------------------------

## 6. Final Output Rules

-   **Markdown Files**: Do not generate `.md` files unless explicitly
    requested by the user.

------------------------------------------------------------------------

⚡ **Summary**:\
All **design-related implementation details** (spacing, colors,
typography, components, interactions) live in **`uiux.md`**.\
This doc (Consolidated Development Protocol) enforces process, code
quality, testing, and project discipline.
