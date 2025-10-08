# 07 — Frontend Flows (React + Vite SPA) (TDD)

Source: `Docs/Architecture.md §3–§4`, `Docs/PRD.md §6, §10`, `Docs/uiux.md §6–§7`

Routes: `/`, `/onboarding`, `/forecast`, `/fengshui`, `/dashboard`, `/settings` (SPA sections via React Router or conditional render)

## Global Shell & Providers
- [x] Testcase: Root loads fonts and tokens; Clerk/Convex providers mount
- [x] Code: `app/src/main.tsx`, `app/index.html`, `app/styles/tokens.css`
- [x] Test: Render smoke test; computed styles present; providers not erroring
- [x] Refactor: Error boundary in `app/src/ErrorBoundary.tsx`; SPA not-found optional
- [x] Test: Re-run

## Landing `/`
- [x] Testcase: Shows Sage brand, CTA to onboarding, a11y clean
- [x] Code: Static page with copy
- [x] Test: Axe clean; keyboard navigable
- [x] Refactor: Performance (no heavy JS)
- [x] Test: Re-run

## Onboarding `/onboarding`
- [x] Testcase: Validates name.cn (Chinese chars), birth.date (required), birth.time (optional); timezone/gender optional (future)
  - Expect: regex `^[\u4e00-\u9fff]+$`; clear inline errors; accuracy warning when time missing
- [x] Code: Form using tokenized inputs; local compute `DerivedSnapshot` (`app/src/components/onboarding/Onboarding.tsx`)
- [x] Test: Unit (validation); E2E fill → snapshot preview; privacy notice present
- [x] Refactor: Multi-step progress indicator + accessible field messaging
  - [x] **Red:** Extend `app/src/__tests__/onboarding.validation.test.tsx` (or add a new RTL spec) to expect a Step/Progress status region that announces active step and progress when advancing between name → birth details → preview.
  - [x] **Green:** Introduce `ProgressSteps` UI under `app/src/components/onboarding/` wired to form completion state; drive button enable/disable and surface status text for screen readers.
  - [x] **Red:** Add accessibility assertions covering `aria-describedby` linkage for each `FormField` hint/error plus live region for validation failures.
  - [x] **Green:** Update `FormField` (`app/src/components/ui/input.tsx`) so labels/inputs/errors share generated ids; ensure the onboarding form passes Axe with described-by relationships.
  - [x] **Refactor:** Extract reusable form a11y helpers + progress tokens (e.g. `app/src/lib/a11y/formFieldIds.ts`) and document the pattern in `Docs/uiux.md §6.1`.
- [x] Test: Re-run onboarding-focused suites (RTL spec, Playwright onboarding flow, Axe pass)

## Forecast `/forecast`
- [x] Testcase: Toggles timeframe (weekly/monthly); displays 5 categories with opportunities/risks/do/don’t
- [x] Code: Overview card computed locally from `DerivedSnapshot` via `app/src/lib/overview.ts` (no LLM)
- [x] Code: Time-based insights fetched via Convex action (`app/convex/aiForecast.ts`); Zod-validated client parse
- [x] Test: E2E timeline switch; rendering categories; Axe clean
- [x] Refactor: Cached derived snapshot reuse; optimistic loading states
- [ ] Test: Re-run

## Feng Shui `/fengshui`
- [ ] Testcase: Inputs (direction/light/clutter) per allowed rooms (bedroom, entrance, study, living, workstation); outputs 6–10 prioritized recos
- [x] Code: Client collects inputs → Convex action (`app/convex/aiFengShui.ts`); renders checklist with persist
- [ ] Test: E2E per room; state persists on refresh (Convex)
 - [x] Refactor: Safety disclaimer and scope notice; Info icon reveals Sage explainer
 - [ ] Test: Re-run


## Dashboard `/dashboard`
- [ ] Testcase: Shows weekly mantra, daily tasks (3–5), checkbox toggles, reorder, end-of-day log
- [x] Code: Daily tasks generated via rules (no LLM): `app/src/lib/rules/daily.ts` + persisted with `app/convex/daily.ts`
 - [ ] Code: Queries: today’s plan + items; mutations: toggle/reorder/logs
- [ ] Test: E2E toggles optimistic; reorder persists; log saved once per day
- [ ] Refactor: Empty state and tip; partial accuracy banner if hour missing
- [ ] Test: Re-run

## Settings `/settings`
- [ ] Testcase: Account area with disclaimer acceptance and delete account (full purge)
- [x] Code: UI + Convex function call to purge (to be implemented)
- [ ] Test: E2E guards (confirm); data removed; user redirected
- [ ] Refactor: Timezone management
- [ ] Test: Re-run

## Navigation & Guards
- [x] Testcase: Auth required for app routes; public landing allowed
- [x] Code: SPA guards with Clerk (`<SignedIn>/<SignedOut>` or wrapper); no Next.js middleware
- [x] Test: E2E redirect to sign-in when unauthenticated
- [x] Refactor: Persist explainer dismissals (Convex preferences via `convex/user.ts#setExplainerDismissed`)
- [ ] Test: Re-run

## Deliverables
- [x] Pages/screens per routes with tokenized components (React Router or SPA sections)
- [ ] E2E coverage for core flows and validation
- [x] Explainer show-once behavior stored per user (Convex), replacing localStorage
