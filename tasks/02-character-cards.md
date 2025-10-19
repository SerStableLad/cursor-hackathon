# Character Cards Experience

Docs/V3PRD.md §6.2 requires BaZi SWOT character cards. The repo has no `app/src/components/characterCards` directory yet and Forecast page currently lacks any card rendering, so we must add the feature incrementally.

## Domain logic
- [x] Test: Add `app/src/lib/characterCards/__tests__/builder.test.ts` covering strengths/weakness/opportunity/pitfall extraction from a derived snapshot (fails because the module does not exist).
- [x] Build: Implement `app/src/lib/characterCards/builder.ts` (or similar) that composes cards per Docs/V3architecture.md §4.3, tagging each entry with BaZi provenance and normalising copy for accessibility.
- [x] Test: Run `pnpm --dir app vitest lib/characterCards` to confirm builder output passes.
- [x] Refactor: Consolidate any duplicated heuristics currently in `lib/overview` or rules, ensuring cards and overview share reusable helpers instead of diverging logic.

## UI integration
- [x] Test: Create `app/src/__tests__/character-cards.view.test.tsx` that renders the Forecast route with mocked card data, expecting five SWOT cards with source badges and share affordance behind a feature flag (fails now).
- [x] Build: Add `app/src/components/characterCards/CharacterCards.tsx` and wire it into `/forecast`, using the new builder and respecting privacy (no raw birth data); include responsive layout + color tokens per architecture doc.
- [x] Test: Execute the new UI test plus a visual regression/Storybook screenshot if available to ensure card spacing and accessibility.
- [x] Refactor: Remove any obsolete overview card placeholders and document the component usage in `Docs/V3architecture.md` if implementation details diverge.
