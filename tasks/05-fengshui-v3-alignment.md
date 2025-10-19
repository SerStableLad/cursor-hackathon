# Feng Shui v3 Alignment

Docs/V3PRD.md §6.5 and Docs/V3architecture.md §5.5 require only entrance + bedroom as mandatory rooms, optional others, compass capture, and provenance tracking. The current implementation (`app/src/pages/FengShui.tsx`) still enforces `['entrance','bedroom','kitchen','study']` and uses legacy Convex fields, so we need to realign.

## Onboarding flow adjustments
- [ ] Test: Extend `app/src/components/fengshui/__tests__/onboarding.state.test.ts` (or add a new one) to assert `createPromptInputFromState` accepts only entrance/bedroom as required, gracefully handles missing optional rooms, and persists compass headings (fails with current constant).
- [ ] Build: Update `REQUIRED_ROOM_AREAS` and related onboarding steps to enforce exactly the mandatory pair, revising UI copy to match the simplified flow and ensuring state persists in `localStorage`.
- [ ] Test: Run the new onboarding state tests and relevant UI specs to confirm behaviour.
- [ ] Refactor: Remove dead partner invite code if no longer applicable, and capture decisions in Docs/V3architecture.md §4.3 if UX changed.

## Convex Feng Shui actions
- [ ] Test: Add `app/convex/__tests__/aiFengShui.generateRoom.v3.test.ts` asserting the action rejects requests missing entrance/bedroom, enforces the 5/hour quota, and writes `fengshuiRecommendations` with `promptHash` + `llmVersion` (should fail now due to schema differences).
- [ ] Build: Update `convex/fengshui.ts` & `convex/aiFengShui.ts` to match the new schema (including `required` flag, `areasKey`, and provenance metadata) while keeping backwards-compatible migrations.
- [ ] Test: Execute the Convex Feng Shui test suite and ensure rate limiting + provenance telemetry fire as expected.
- [ ] Refactor: Prune any now-unused `internalFengShui` helpers and consolidate serialization logic in `lib/fengshui`.
