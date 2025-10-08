# Flowify Architecture

Version: 1.0 • Scope: MVP (as defined in Docs/PRD.md)

This document translates the PRD (Docs/PRD.md), Sage UI/UX spec (Docs/uiux.md), and development protocol (agent.md) into a cohesive, design-led architecture. It defines boundaries, flows, and conventions so design tokens remain the single source of truth and the product experience feels consistently “Sage”.

---

## 1. System Overview

- Frontend: React (Vite) SPA, TypeScript, TailwindCSS, token-first UI primitives.
- Local Engine: In-browser BaZi (Zi Ping) + Chinese name analysis; runs client-only.
- Backend: Convex (DB, queries/mutations/actions/cron) as the single API surface.
- Auth: Clerk.
- AI Layer: Gemini 2.5 Flash (server-side in Convex actions) with strict Zod validation.
- Privacy: Raw inputs (name, birth date/time) never persisted; only derived snapshots + generated insights stored.

Guiding Principle: Design-first, privacy-first. Compute sensitive inputs locally, persist derived-only facts, and render consistently using tokens from Docs/uiux.md.

---

## 2. Design-Led Architecture

All visual, interactive, and content design derives from Docs/uiux.md. Do not hardcode colors/spacing/typography; always consume tokens.

- Tokens Source of Truth: Docs/uiux.md Section 4 (JSON) and 12 (YAML summary).
- Token Surfaces:
  - CSS Custom Properties: Expose tokens via `app/styles/tokens.css` (imported by `app/src/index.css`) as `--sage-*` variables.
  - Tailwind Theme: Mirror tokens via Tailwind theme extension so utility classes map cleanly (e.g., `text-sage-ink`, `bg-sage-parchment`).
  - Component Props: For variants (primary/secondary/ghost), map to token aliases instead of raw values.

Design Application Rules (from Docs/uiux.md):
- Color: Use palette exactly; maintain WCAG AA contrast (4.5:1 body, 3:1 large).
- Typography: Headings → "Cormorant Garamond"; Body/UI → "Inter" family.
- Spacing/Layout: 8pt grid; spacing scale [4,8,12,16,24,32,40,48].
- Borders/Shadows: Use tokenized border and shadow definitions.
- Focus: Use `focus.ring` token; ensure visible focus for all interactive elements.
- Motion: Minimal; respect reduced motion.

Component Tokens → Variants → States:
- Buttons
  - Variants: primary (cinnabarRed), secondary (jadeGreen), ghost (inkBlack outline).
  - States: hover ±6% luminance, focus ring, disabled at 60% opacity.
- Cards: riceWhite surface on agedParchment; radius=4px; shadow.soft.
- Inputs: default border=stoneGray; focus=inkBlack/jadeGreen with focus.ring; error=cinnabarRed.

Sage Explainers (First-Visit Only):
- Show-once per screen, persist dismissal per user. Provide “Sage’s Words” info action to revisit.
- Persist in backend user preferences (see 6. Data Model) rather than localStorage to sync across devices (see `app/convex/user.ts#setExplainerDismissed`).

---

## 3. Frontend Architecture (React + Vite SPA)

Screens/Routes (indicative; implement with React Router or SPA sections):
- `/` Landing
- `/onboarding` Collect inputs (name, date, time?; timezone/gender optional)
- `/forecast` Overview + time-based (yearly/monthly/weekly)
- `/fengshui` Room-based guidance
- `/dashboard` Daily mantra + tasks + reflection
- `/settings` Account, disclaimer, delete

Layout & Composition:
- Global Shell: Fonts loaded in `app/index.html`; token variables via `app/styles/tokens.css` + `app/src/index.css`; Clerk and Convex providers in `app/src/main.tsx`.
- Screen Layouts: Each feature screen composes from shared primitives (buttons, inputs, card) and patterns (forms, lists, checklist).
- Accessibility: Every interactive element must have keyboard and ARIA affordances; retain focus visible.

State & Data Boundaries:
- Local-Only Engine: BaZi + name analysis computes a Derived Snapshot in the client. No raw input leaves the device.
- Server Data: Convex stores derived snapshots and generated content (forecasts, Feng Shui recos, daily tasks, reflections).
- UI State Sync: Checks/toggles and explainer dismissals persist per-user via Convex so multiple devices stay in sync.

Design Integration:
- Token Injection: Tokens available as CSS vars on `:root` from `app/styles/tokens.css` and mapped to Tailwind-like utilities; do not use arbitrary hex/rgb in components.
- Typography: Load and apply "Cormorant Garamond" (headings) and "Inter" (body) with fallbacks (see `app/index.html`).
- Theme Hooks: Provide a thin helper to read token values (for JS computations like hover luminance adjustments).

---

## 4. Component System

Layers:
- Primitives (`app/src/components/ui`): Button, Card, Input, Select, Checkbox, Modal, Tabs, Badge. Each primitive reads tokens and exposes `variant`, `size`, and `state` props.
- Patterns (`app/src/components/patterns`): FormRow, Fieldset, Checklist, Metric, EmptyState. Encapsulate accessibility rules and spacing.
- Feature Components (screen-level): ForecastCard, TaskList, ReflectionModal. Compose primitives/patterns and wire data.

Conventions:
- No inline styles for brand colors/spacing; use tokenized utilities/classes.
- Maintain <500 LOC per file. Co-locate feature components with pages.
- Dedicated accessibility stories/checks for each primitive (keyboard flow, focus ring, error state, ARIA).

Example: Buttons
- Props: `variant: 'primary'|'secondary'|'ghost'`, `size: 'sm'|'md'|'lg'`, `disabled?: boolean`.
- Styling: Map to tokens (`bg: cinnabarRed`, `text: riceWhite`, `focus: focus.ring`).
- Interactions: Hover luminance via a shared util; no color literals.

---

## 5. Core Flows (Design + Data)

5.1 Onboarding (flow.onboarding)
- Inputs: `name.cn` (Chinese chars only), `birth.date`, `birth.time?`, `timezone`, `gender?`.
- Validation: Enforce regex for `name.cn` and ISO-8601 dates with timezone awareness.
- Engine: Compute pillars, Day Master, element scores, imbalances; set `accuracy = 'partial'` if time missing.
- Persist: Save only Derived Snapshot.
- UX: Show Sage Explainer once (privacy reassurance). CTA routes to Forecast.

5.2 BaZi Forecast (flow.bazi)
- Display: Element balance, category insights (health, wealth, career, relationships, personalGrowth).
- Actions: CTA “Create Flow & Balance” → Feng Shui.
- Tone: Sage voice; avoid absolutes; emphasize guidance not fate.

5.3 Feng Shui Guidance (flow.fengshui)
- Inputs: direction/light/clutter by room (bedroom, entrance, study/living/workstation).
- Output: 6–10 ranked recos with rationale, element tagging, effort/impact.
- UI: Checklist with apply/skip; persist state.

5.4 Daily Flow (flow.daily)
- Display: Weekly mantra; daily 3–5 micro-tasks (5–20 min) with element emojis.
- Loop: Check off tasks; end-of-day reflection log.
- Persist: Daily plan and per-task rows (normalized) plus logs per date; show subtle progress cues.

---

## 6. Data Model (Convex)

Collections (derived-only content):
- `users`: clerkId, timezone, acceptedDisclaimerAt, preferences (e.g., `explainersSeen: string[]`).
- `baziSnapshots`: pillars, dayMaster, elementScores, imbalances, nameSummary, accuracy, createdAt.
- `forecasts`: type (yearly/monthly/weekly), period, insights (five fixed categories).
- `fengshuiRecos`: locationType, areas, inputs, ranked recommendations (6–10).
- `dailyPlans`: one row per user per date; fields: `taskDate`, `mantraOfTheDay?`, `createdAt`.
- `dailyTaskItems`: one row per task; fields: `planId`, `userId` (denormalized), `taskDate` (denormalized), `text`, `elementEmoji` (🌱/🔥/🪨/⚔️/💧), `minutes` (5–20), `done`, `skipped`, `sortOrder`, `createdAt`.
- `logs`: daily reflection entries.

Schemas: Define Zod types shared by client/server; reject or retry invalid LLM outputs. See also Docs/Arch.md Section 3.1 for detailed Zod examples.

Privacy Invariants:
- Never store raw name/date/time/timezone used for computation.
- All records scoped by `userId`; access-controlled via Clerk session.

---

### 6.1 Daily Tasks Normalization (users:dailyTasks = many; one per date; each task = one row)

Rationale: Normalize daily tasks for simpler toggles, partial updates, and efficient queries.

- Relationships
  - `users` 1 — n `dailyPlans` (one plan per date)
  - `dailyPlans` 1 — n `dailyTaskItems` (3–5 tasks per plan)
  - `users` 1 — n `logs` (one reflection per date)

- Indexes & Uniqueness
  - `dailyPlans`: index `by_user_date (userId, taskDate)` and enforce uniqueness in code
  - `dailyTaskItems`: indexes `by_plan (planId)`, `by_user_date (userId, taskDate)`, optional `by_user_done (userId, done, taskDate)`

- Typical Operations
  - Get or create today’s plan by `(userId, taskDate)`; insert 3–5 `dailyTaskItems`
  - Read tasks by `planId` for rendering in dashboard
  - Toggle `done/skipped` on a single `dailyTaskItems` row
  - Reorder tasks by updating `sortOrder`

Convex schema sketch:
```ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  dailyPlans: defineTable({
    userId: v.string(),
    taskDate: v.string(), // YYYY-MM-DD in user's local tz
    mantraOfTheDay: v.optional(v.string()),
    createdAt: v.string(),
  }).index("by_user_date", ["userId", "taskDate"]),

  dailyTaskItems: defineTable({
    planId: v.id("dailyPlans"),
    userId: v.string(),       // denormalized for fast filters
    taskDate: v.string(),     // denormalized (YYYY-MM-DD)
    text: v.string(),
    elementEmoji: v.union(
      v.literal("🌱"), v.literal("🔥"), v.literal("🪨"), v.literal("⚔️"), v.literal("💧")
    ),
    minutes: v.number(),
    done: v.boolean(),
    skipped: v.boolean(),
    sortOrder: v.number(),
    createdAt: v.string(),
  })
    .index("by_plan", ["planId"]) 
    .index("by_user_date", ["userId", "taskDate"]) 
    .index("by_user_done", ["userId", "done", "taskDate"]),
});
```


## 7. AI Orchestration

Actions (server-side only):
- `ai.generateOverview(derivedSnapshot)`
- `ai.generateForecast({ derivedSnapshot, type, period })`
- `ai.generateFengShui({ derivedSnapshot, areas, inputs })`
- `ai.generateDailyTasks({ derivedSnapshot, weekTag })`

Prompting Contracts:
- Strict JSON outputs matching Zod schemas (categories, recos, tasks).
- Safety: Ban medical/financial/psychological advice; produce clear, actionable, non-absolute guidance.
- Retries: On validation failure, retry with error-conditioned prompt up to a small limit.
  For daily tasks, persist by upserting `dailyPlans` and inserting `dailyTaskItems` (normalized model).

---

## 8. Accessibility & Internationalization

- WCAG AA contrast; test token combinations for charts/labels.
- Keyboard-navigable flows; logical tab order; visible focus ring.
- Language: concise labels, clear errors. No slang/hype/fear.
- i18n: Chinese name preserved exactly; dates stored in UTC, rendered local.

---

## 9. Error Handling, Resilience, and Cost

- Client: Validations upfront; surface `accuracy = 'partial'` when time missing; friendly, non-alarming copy.
- Network: Optimistic UI for toggles; retry/backoff for AI requests; rate limits per-user for LLM actions.
- Caching: Reuse latest derived snapshot for repeated requests; avoid regenerating identical forecasts/periods.

---

## 10. Directory & Conventions

Suggested layout (align with existing structure):

```
app/
  app/
    (layout, pages)
  components/
    ui/            # primitives (tokens-applied)
    patterns/      # compositional patterns
  lib/
    bazi-engine/   # client-only compute
    zod-schemas/   # shared types for AI + DB
  styles/
    tokens.css     # --sage-* variables (from Docs/uiux.md)
convex/
  actions/         # ai.* server-side
  functions/       # queries/mutations
  cron/            # weekly task generation
Docs/
  PRD.md
  uiux.md
  Architecture.md
```

Coding Guidelines (see agent.md):
- Always use tokens from Docs/uiux.md. No hardcoded values.
- Keep files <500 LOC. Favor composition and reuse.
- Update documentation when adding/changing components or patterns.

---

## 11. Definition of Done (Design-Focused)

- Tokens exported as CSS vars and Tailwind theme utilities; primitives consume them exclusively.
- Primitives cover buttons/cards/inputs with variants and states per Docs/uiux.md.
- Onboarding validates inputs, computes snapshot locally, persists derived-only.
- Forecast/FengShui/Daily flows render per spec with accessible interactions.
- Sage Explainers implemented as show-once per screen, persisted per user.
- All AI outputs validated with Zod before persist.

---

## 12. Notes & Alignment

- This document complements Docs/Arch.md (deeper technical API and schema details). Use this file for design-driven decisions and Docs/Arch.md for lower-level contracts and examples.
- If discrepancies arise, defer visual/interaction details to Docs/uiux.md and data/API contracts to Docs/Arch.md/PRD.md.
