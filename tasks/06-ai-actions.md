# 06 — AI Actions & Rules: Forecast/Feng Shui (AI) + Overview/Daily (Rules) (TDD)

Source: `Docs/Architecture.md §1, §7, §9`, `Docs/PRD.md §9`, `Docs/uiux.md §6`

Goal: Server-only AI for forecasts and Feng Shui with strict Zod validation, retries, safety, and caching; Overview and Daily Tasks generated via deterministic templates/rules (no LLM).

## Shared Contracts
- [x] Testcase: Schemas validate AI outputs for forecast and Feng Shui
- [x] Code: `app/src/lib/zod-schemas/{forecast,fengshui}.ts`
- [x] Test: Valid/invalid fixtures; helpful error messages
- [x] Refactor: Narrow types; enums for categories and rooms
- [x] Test: Re-run
- [x] Code: Types (not AI/Zod-enforced) for rule outputs: `app/src/lib/types/{overview,daily}.ts`

## AI Actions
- [x] Testcase: `ai.generateForecast({ derivedSnapshot, type, period })`
- [x] Code: `app/convex/aiForecast.ts`
- [x] Test: Weekly/monthly fixtures return 5 categories with required fields (Zod)
 - [x] Refactor: Caching by `(userId, type, periodHash)` per cost control
 - [x] Refactor: Rate limit per-user (forecasts)
 - [x] Test: Re-run

- [x] Testcase: `ai.generateFengShui({ derivedSnapshot, areas, inputs })`
- [x] Code: `app/convex/aiFengShui.ts`
- [x] Test: 6–10 prioritized recos; rationale present; rooms limited to allowed scope
 - [x] Refactor: Input guardrails (no advanced overlays); safety filter post-process
 - [x] Refactor: Rate limit per-user (fengshui)
 - [x] Test: Re-run

## Rule-Based Generators (No LLM)
- [x] Testcase: `overview.compute(derivedSnapshot)` returns deterministic cards/summary
- [x] Code: `app/src/lib/overview.ts` (templates/rules only)
- [x] Test: Fixtures for high/low elements; copy is consistent and bounded
- [x] Refactor: i18n tokens ready; tone adjustable
 - [x] Test: Re-run

- [x] Testcase: `dailyRules.generate({ derivedSnapshot, weekTag })` → 3–5 tasks with element emojis and minutes (5–20)
- [x] Code: `app/src/lib/rules/daily.ts` (pure function) + integrate existing Convex persistence
- [x] Code: Use existing `app/convex/daily.ts` mutations to upsert plan and seed items
- [x] Test: Deterministic outputs by seed; satisfies schema in `app/convex/schema.ts`
- [x] Refactor: No LLM calls; hooks for future “variety mode”
 - [x] Test: Re-run

## Safety & Rate Limits (AI Endpoints Only)
 - [x] Testcase: Safety filters block medical/financial/psychological advice
 - [x] Code: Rule-based post-process filter on AI outputs; drop/soften unsafe content
 - [x] Test: Fixtures containing banned content → removed/rewritten
 - [x] Refactor: Per-user rate limits on `aiForecast` and `aiFengShui`
 - [x] Test: Re-run

## Error Handling & Retries (AI Endpoints Only)
 - [x] Testcase: On Zod failure, retry with error-conditioned prompt (bounded)
 - [x] Code: Retry with exponential backoff and logs (no PII); cap attempts
 - [x] Test: Inject invalid JSON once → success on retry
 - [x] Refactor: Telemetry hooks (internal logs only in MVP)
 - [x] Test: Re-run

## Deliverables
- [x] Zod schemas and fixtures for AI outputs (forecast, Feng Shui)
- [x] Convex AI actions with safety, retry, and caching
- [x] Rule-based Overview and Daily generators with tests
- [x] Tests with stubbed LLM paths and Convex harness
