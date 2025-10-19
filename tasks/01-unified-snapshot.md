# Unified Snapshot Upgrade

Docs/V3PRD.md §6.1 and Docs/V3architecture.md §5.2 call for a unified BaZi + Zi Wei snapshot pipeline. We now have the initial action + frontend wiring in place; finish validation, testing, and cleanup to avoid regressing brownfield behaviour.

## Backend snapshot pipeline
- [x] Test: Add `app/convex/__tests__/aiSnapshot.generate.test.ts`
  - [x] Call the upcoming `api.aiSnapshot.generate` action through the convex test harness.
  - [x] Assert hashed inputs are used (no raw birth data in the prompt or db).
  - [x] Verify the action writes/updates a `snapshots` doc containing `snapshotHash`, `inputHash`, `baziData`, `ziweiData`, provenance metadata, and timestamps.
  - [x] Confirm the action returns cached data on subsequent identical requests and does not re-hit Gemini.
- [x] Build: Backend implementation tasks
  - [x] Extend `app/convex/schema.ts` with `snapshots` + `characterCards` tables in line with Docs/V3architecture.md §7 (indexes, provenance fields).
  - [x] Add `convex/aiSnapshot.ts` action that creates/updates snapshots, merges provenance, and exports helper types.
  - [x] Introduce internal query/mutation helpers if needed (e.g., for cache lookups) and update `_generated/api`.
  - [x] Ensure Gemini prompt lives beside other AI interactions, uses hashed inputs only, and validates output via Zi Wei Zod schema.
- [ ] Test: Execute `pnpm --dir app vitest convex/__tests__/aiSnapshot.generate.test.ts`
  - [ ] Confirm run passes and document any required environment variables (Gemini key) for local dev. *(Blocked: local Node version is v22, package enforces <21. Need compatible runtime to run Vitest.)*
- [x] Refactor: Deprecate legacy `bazi.saveDerived`
  - [x] Remove old mutation + associated Convex client exports.
  - [x] Update all callers/tests to consume new snapshot action/query APIs.
  - [x] Leave migration note in `Docs/Archived/` describing how existing users are handled.

## Frontend onboarding flow
- [x] Test: Add `app/src/__tests__/onboarding.v3.test.tsx`
  - [x] Mock `api.aiSnapshot.generate` to return canned BaZi + Zi Wei data.
  - [x] Verify the form hashes inputs before calling the action.
  - [x] Ensure unified snapshot persists to localStorage under `snapshot.v3` and navigation to `/forecast` occurs.
- [x] Build: Update onboarding + snapshot context
  - [x] Replace direct `bazi.saveDerived` usage with `api.aiSnapshot.generate`.
  - [x] Extend `DerivedSnapshotContext` to store `{version:'v3', snapshotHash, bazi, ziwei, provenance}` with migration from v2 localStorage keys.
  - [x] Implement hashed birth payload helper + loading/error states per Docs/V3architecture.md §4.3.
  - [x] Ensure UI labels provenance (accuracy, source badges) without exposing raw inputs.
- [ ] Test: Run `pnpm --dir app vitest onboarding.v3` (or entire suite)
  - [ ] Include Playwright onboarding smoke if available to catch navigation regressions. *(Blocked by Node >=22 runtime; needs compatible environment.)*
- [x] Refactor: Cleanup + documentation
  - [x] Remove snapshot preview remnants and unused storage utilities.
  - [x] Align storage helper naming to match `snapshot.v3`.
  - [x] Update privacy boundary notes in `Docs/V3architecture.md` / `Docs/Archived` if new behaviors introduced.
