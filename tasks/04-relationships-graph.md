# Relationships Graph

Docs/V3PRD.md §6.4 and Docs/V3architecture.md §§4.3, 5.4 introduce a 20-person relationships graph with compatibility narratives. The repo currently lacks any `relationships` Convex modules or React components, so this work can proceed cleanly with TDD.

## Convex relationships API
- [ ] Test: Create `app/convex/__tests__/relationships.upsert.test.ts` asserting a new `api.relationships.upsert` mutation enforces the 20-entry cap, hashes contact birthdates into `pairHash`, and updates narratives atomically (fails now).
- [ ] Build: Add `relationships` (and optional `relationshipInvites`) tables to `app/convex/schema.ts`, implement `convex/relationships.ts` + internal helpers invoking `aiRelationships.generateNarrative`, and export generated client bindings.
- [ ] Test: Run `pnpm --dir app vitest convex/__tests__/relationships.upsert.test.ts` and related suites for coverage.
- [ ] Refactor: Backfill migration utilities and document retention policy choices per Docs/V3architecture.md §12 once tests pass.

## Compatibility narrative action
- [ ] Test: Write `app/convex/__tests__/aiRelationships.generateNarrative.test.ts` stubbing Gemini to ensure the action returns synergy/conflict sections, caches by `pairHash`, and respects retry/fallback rules (fails now).
- [ ] Build: Implement `convex/aiRelationships.ts` with prompt hashing, provenance logging, and rate limiting consistent with other AI actions.
- [ ] Test: Execute the new action test suite and confirm telemetry events emit (`ai.relationships.*`) as expected.
- [ ] Refactor: Share LLM helper utilities across AI modules to avoid duplicate retry logic.

## Frontend graph workspace
- [ ] Test: Add `app/src/__tests__/relationships.graph.test.tsx` that mounts a Relationships page, seeds mocked nodes, and expects D3-driven layout with keyboard navigation + detail panel (fails now).
- [ ] Build: Introduce a `app/src/pages/Relationships.tsx`, `components/relationships/RelationshipsGraph.tsx`, and a `zustand` store caching positions; integrate with router and ensure add/delete flows call the new Convex APIs.
- [ ] Test: Run the component tests and a Playwright scenario covering add/update/delete within the 20-person cap.
- [ ] Refactor: Extract shared color tokens, ensure accessibility annotations (focus rings, ARIA labels), and update Docs/V3architecture.md if any UX compromises were necessary.
