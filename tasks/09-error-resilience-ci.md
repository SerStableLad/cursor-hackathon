# 09 — Error Handling, Resilience, and CI/CD (TDD)

Source: `Docs/Architecture.md §9`, `Docs/PRD.md §4, §11`, `agent.md §5`

## Client Resilience
- [ ] Testcase: Optimistic UI for task toggles with rollback on failure
- [ ] Code: Local state update first; retry/backoff on failure
- [ ] Test: Simulate server failure via MSW; verify rollback
- [ ] Refactor: Toast/surface friendly copy (no alarmist tone)
- [ ] Test: Re-run

- [ ] Testcase: Caching and reuse of latest derived snapshot
- [ ] Code: memo + cache keyed by inputs (local-only)
- [ ] Test: Access snapshot across views without recompute
- [ ] Refactor: Invalidate on input change
- [ ] Test: Re-run

## AI Cost & Caching
- [ ] Testcase: Repeated identical forecast requests hit cache
- [ ] Code: Cache key `(userId,type,periodHash)`
- [ ] Test: Hit count metrics in dev logs
- [ ] Refactor: TTL policy
- [ ] Test: Re-run

## CI/CD Pipeline
- [ ] Testcase: CI runs lint, typecheck, unit, e2e, build in parallel
- [ ] Code: `.github/workflows/ci.yml` with caching and matrix
- [ ] Test: PR shows green checks
- [ ] Refactor: Required checks configured
- [ ] Test: Re-run

## Release Checks (Manual/Automated)
- [ ] Testcase: Production build a11y audit (Axe) score baseline
- [ ] Code: Playwright trace and screenshots as artifacts
- [ ] Test: Review artifacts on PRs
- [ ] Refactor: Fail-fast thresholds configurable
- [ ] Test: Re-run

## Deliverables
- [ ] Optimistic UI patterns with tests
- [ ] AI caching with tests
- [ ] CI pipeline config
- [ ] Release audit steps

