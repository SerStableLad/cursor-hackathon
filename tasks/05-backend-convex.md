# 05 — Backend: Convex Schema, Queries, Mutations (TDD)

Source: `Docs/Architecture.md §5–§6 (normalized daily tasks)`, `Docs/PRD.md §8`, `Docs/uiux.md §6`

Goal: Single API surface via Convex. Persist only derived data and generated content. Normalize daily tasks per Architecture.

## Schema (Convex)
- [ ] Testcase: Schema types compile; indexes exist as designed
- [x] Code: Define tables:
  - `users` (clerkId, timezone, preferences)
  - `baziSnapshots` (userId, pillars, dayMaster, elementScores, imbalanceSummary, nameAnalysis)
  - `forecasts` (userId, type: yearly|monthly|weekly, insights JSON)
  - `fengshuiRecos` (userId, locationType, recos JSON)
  - `dailyPlans` (userId, taskDate, mantraOfTheDay, createdAt) with `by_user_date`
  - `dailyTaskItems` (planId, userId, taskDate, text, elementEmoji, minutes, done, skipped, sortOrder, createdAt) with indexes per Arch
  - `logs` (userId, date, dailyReflection)
- [ ] Test: Convex test harness creates tables; indexes queryable
- [x] Refactor: Tighten types; enums via `convex/values`
- [ ] Test: Re-run

## Auth & Access Control
- [x] Testcase: All queries/mutations check Clerk session and scope by userId
  - Expect: cross-user access denied
- [x] Code: Helper to extract `userId` from Clerk
- [x] Test: Unit tests with mocked session
- [ ] Refactor: Decorators for auth on functions
- [x] Test: Re-run

## Queries/Mutations
- [x] Testcase: Get or create today’s plan by `(userId, taskDate)`
- [x] Code: `functions/daily.getOrCreatePlan` → returns planId
- [x] Test: Idempotent behavior; uniqueness enforced in code
- [x] Refactor: Upsert pattern documented
- [x] Test: Re-run

- [x] Testcase: Insert 3–5 `dailyTaskItems` for a plan
- [x] Code: `functions/daily.seedTasks`
- [x] Test: Validates bounds; element emoji enum
- [x] Refactor: Deterministic `sortOrder`
- [x] Test: Re-run

- [x] Testcase: Toggle `done`/`skipped` on a single task item
- [x] Code: `functions/daily.toggleTask`
- [ ] Test: Optimistic update path considered (see Frontend)
- [x] Refactor: Update `updatedAt` if needed
- [x] Test: Re-run

- [x] Testcase: Reorder tasks (drag/drop → `sortOrder` update)
- [x] Code: `functions/daily.reorderTasks`
- [x] Test: Stable ordering across reorder operations
- [x] Refactor: Batch updates
- [x] Test: Re-run

- [x] Testcase: Logs CRUD
- [x] Code: `functions/logs.upsert`
- [x] Test: Only one log per date per user
- [x] Refactor: Index by `(userId, date)`
- [x] Test: Re-run

## Preferences & Explainers
- [x] Testcase: Persist explainer dismissals per screen
- [x] Code: `functions/user.setExplainerDismissed(key)`
- [x] Test: Read/update semantics; per-user isolation
- [x] Refactor: Merge into `users.preferences`
- [x] Test: Re-run

## Deliverables
- [x] Convex schema and indexes per Architecture
- [x] Authenticated functions for daily plans, tasks, logs, preferences
- [x] Tests for idempotency, uniqueness, and access control
