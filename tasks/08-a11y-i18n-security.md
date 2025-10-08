# 08 — Accessibility, Internationalization, Security & Privacy (TDD)

Source: `Docs/uiux.md §8–§9`, `Docs/Architecture.md §2, §3, §8–§9`, `Docs/PRD.md §12`

## Accessibility
- [ ] Testcase: Axe passes for all pages; visible focus on all controls
- [ ] Code: Global focus ring via tokens; fix ARIA roles/labels
- [ ] Test: Playwright + Axe per route; keyboard traversal tests
- [ ] Refactor: Skip links and landmark roles
- [ ] Test: Re-run

- [ ] Testcase: Contrast compliance for tokens and component states
- [ ] Code: Programmatic contrast checks + manual spot tests
- [ ] Test: Thresholds: 4.5:1 body, 3:1 large
- [ ] Refactor: Document forbidden token pairs
- [ ] Test: Re-run

## Internationalization & Data Handling
- [ ] Testcase: Chinese names preserved exactly; no normalization
- [ ] Code: Inputs and renderers avoid trimming/transforming CJK
- [ ] Test: Unit tests for Unicode handling
- [ ] Refactor: Date storage in UTC; render local; TZ-aware
- [ ] Test: Golden TZ fixtures

## Security & Privacy
- [ ] Testcase: No raw PII persisted (name, birthdate/time/timezone)
- [ ] Code: Type-level separation; server accepts only derived snapshot
- [ ] Test: Type and runtime guards; attempt to persist raw → fail fast
- [ ] Refactor: Purge path deletes all user data
- [ ] Test: E2E delete account flow

## Legal & Copy
- [ ] Testcase: Disclaimer shown and must be accepted before full use
- [ ] Code: Settings + first-run gating
- [ ] Test: Blocked routes until acceptance; state persists
- [ ] Refactor: Copy from PRD §12
- [ ] Test: Re-run

## Deliverables
- [ ] Axe-clean pages with keyboard coverage
- [ ] i18n correctness for CJK inputs and TZ
- [ ] Privacy invariants enforced end-to-end
- [ ] Disclaimer gating wired

