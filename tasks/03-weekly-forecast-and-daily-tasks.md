# Weekly Forecast & Daily Task Seeding

Docs/V3PRD.md §6.3 and Docs/V3architecture.md §§5.3, 4.3 specify a 12-week Zi Wei timeline with daily tasks seeded from weekly insights. The current Convex layer (`convex/aiForecast.ts`, `convex/daily.ts`) still targets mixed period forecasts and legacy `dailyPlans` tables, while `app/src/pages/Forecast.tsx` only shows element balance + overview. This checklist replaces that pipeline.

## Weekly forecast action
- [x] Test: Write `app/convex/__tests__/aiForecastWeekly.test.ts` expecting a new `api.aiForecast.generateWeekly` action to cache by `weekHash`, enforce the 5/hour limit, and persist to a `forecasts` table with `{ weekStart, weekEnd, promptHash, llmVersion }` (fails now).
- [x] Build: Update `app/convex/schema.ts` to reshape `forecasts` for weekly-only data, add supporting internal modules, and implement the new action per architecture requirements (including provenance + retries).
- [x] Test: Run `pnpm --dir app vitest convex/__tests__/aiForecastWeekly.test.ts` to confirm caching and rate limiting logic.
- [x] Refactor: Remove obsolete period types (`daily/monthly/yearly`) and dead helpers (`isCurrentPeriod` variants) once the weekly-only path passes tests.

## Daily task seeding with provenance
- [x] Test: Create `app/convex/__tests__/dailyTasks.seedFromWeekly.test.ts` that drives a `dailyTasks.seedFromWeekly` mutation expecting provenance payload `{ bazi: string[], ziwei: string[] }`, deterministic ordering by `weekHash`, and no duplicate seeding (fails with current `dailyPlans` implementation).
- [x] Build: Replace `dailyPlans`/`dailyTaskItems` tables with the v3 `dailyTasks` schema, implement the new mutation + toggle/reorder equivalents, and ensure backfill/migration helpers exist for legacy data.
- [x] Test: Execute the new Convex daily tasks test suite plus any existing daily task tests to verify compatibility.
- [x] Refactor: Delete unused daily planner UI in `app/src/pages/Dashboard.tsx` or wrap behind a legacy flag, updating docs about migration behaviour.

## Frontend forecast timeline
- [x] Test: Add `app/src/__tests__/forecast.timeline.test.tsx` covering rendering of a 12-week rolling window, cache refresh button, and daily task provenance tooltip (fails now because UI missing).
- [x] Build: Implement `app/src/components/forecast/ForecastTimeline.tsx`, `DailyTasksPanel.tsx`, and integrate them into `Forecast.tsx`, using `date-fns` for ISO weeks and `@floating-ui/react` for tooltips as per architecture doc.
- [x] Test: Run the new component tests and a Playwright smoke validating weekly scroll + task interaction.
- [x] Refactor: Remove the old overview-only layout, coalesce shared typography tokens, and document the new flow in `Docs/V3architecture.md` if adjustments were necessary.
