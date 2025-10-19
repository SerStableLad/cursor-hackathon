# Provenance & Guardrails

Docs/V3PRD.md §6.3 and Docs/V3architecture.md §§6, 8 outline strict provenance logging, JSON schema validation, retries, and telemetry naming for every AI call. Existing helpers (`convex/llm.ts`, `lib/ai/forecast.ts`) log prompts but do not yet expose prompt hashes, source attribution fields, or shared fallback orchestration. This task introduces the guardrails layer before other features depend on it.

## Shared prompt builders
- [ ] Test: Add `app/src/lib/ai/__tests__/prompts.contracts.test.ts` that exercises new builders (`buildSnapshotPrompt`, `buildWeeklyForecastPrompt`, etc.), verifying they embed `sourceAttribution` scaffolding and produce deterministic prompt hashes (fails now).
- [ ] Build: Implement `app/src/lib/ai/prompts.ts` plus helper utilities for hashing, schema enforcement, and fallback payloads; update existing AI modules to consume the new builders.
- [ ] Test: Run `pnpm --dir app vitest lib/ai/prompts` to ensure prompt construction stays deterministic.
- [ ] Refactor: Delete duplicated prompt strings from `convex/aiForecast.ts`, `convex/aiFengShui.ts`, etc., consolidating around the shared builder.

## Telemetry & provenance helpers
- [ ] Test: Create `app/convex/__tests__/telemetry.provenance.test.ts` that mocks the telemetry emitter to ensure each AI action logs `ai.<feature>.<status>` events with `promptHash`/`llmVersion`, and that provenance payloads persist to Convex tables (fails with current implementation).
- [ ] Build: Extend `convex/llm.ts` (or add a new module) with reusable `withRetries`, provenance struct creation, and telemetry emission; retrofit existing actions to use it.
- [ ] Test: Execute the telemetry test suite and existing AI action tests to confirm integration.
- [ ] Refactor: Document the shared guardrail approach in Docs/V3architecture.md §6 and ensure lint rules (if any) enforce prompt hashing usage.
