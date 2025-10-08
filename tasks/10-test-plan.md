# 10 — Cross-Cutting Test Plan and Traceability

Source: `Docs/uiux.md §11 QA`, `Docs/PRD.md §10`, all epic tasks

Goal: Ensure every PRD acceptance criterion maps to one or more automated tests.

## Mapping PRD Acceptance → Tests
- [ ] Colors & typography match tokens
  - Tests: `02-design-tokens-theme` unit; UI snapshots in `03-ui-components`
- [ ] Buttons show correct hover/focus/disabled styles
  - Tests: Unit + Playwright in `03-ui-components`
- [ ] Onboarding enforces validation rules and routes to BaZi
  - Tests: E2E in `07-frontend-flows` onboarding
- [ ] BaZi shows elements, narratives, and categories
  - Tests: E2E forecast view + schema validation for AI outputs
- [ ] Feng Shui shows room-based checklist and saves state
  - Tests: E2E fengshui page + Convex persistence
- [ ] Daily view shows mantra, actions, and end-of-day log; loop works
  - Tests: E2E dashboard
- [ ] Explainers show once per screen; info icon reveals on demand
  - Tests: E2E explainers + preferences persistence

## Coverage Targets
- [ ] Unit: ≥ 80% statements on local engine and UI primitives
- [ ] E2E: Critical flows green; trace on failure
- [ ] A11y: Axe clean; contrast check programmatic

## Test Data & Fixtures
- [ ] Golden fixtures for Zi Ping + name analysis (see `11-content-assets.md`)
- [ ] Stubbed AI outputs (valid/invalid) for retry logic
- [ ] Convex seeded test data for daily plans

## Tooling Commands
- [ ] `pnpm test` (Vitest)
- [ ] `pnpm test:e2e` (Playwright)
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm build`

