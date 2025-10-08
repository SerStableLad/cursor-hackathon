# Flowify Build Plan — Overview

Source: `Docs/PRD.md`, `Docs/Architecture.md`, `Docs/uiux.md`

This plan breaks the MVP into epics with unambiguous, TDD-first checklists. Each epic follows the cycle: testcase → code → test → refactor → test. See individual files for details.

## Meta Checklist
- [x] Create `tasks/` folder and seed TDD plans
- [ ] Confirm stack choices, test runners, and CI scope with team
- [ ] Lock non-goals (no analytics, no monetization in MVP)
- [ ] Confirm privacy posture (derived-only storage) and legal disclaimer copy

## MVP Scope (PRD §13 Phase 1)
- Onboarding with Sage explainer
- Local-only BaZi chart (Zi Ping) + name analysis
- Weekly/monthly forecasts (5 categories)
- Daily task generator (3–5 items, 5–20 min)
- Feng Shui recommendations (bedroom, entrance, study, living room)

## Epics and Files
- Project setup and quality gates → `01-project-setup.md`
- Tokens, theming, Tailwind mapping → `02-design-tokens-theme.md`
- UI primitives (shadcn/ui-aligned) → `03-ui-components.md`
- Local engine: BaZi + Name analysis → `04-local-engine-bazi.md`
- Backend: Convex schema + queries/mutations → `05-backend-convex.md`
- AI layer: Actions, Zod contracts, retries → `06-ai-actions.md`
- Frontend flows (App Router pages) → `07-frontend-flows.md`
- Accessibility, i18n, security/privacy → `08-a11y-i18n-security.md`
- Resilience and CI/CD → `09-error-resilience-ci.md`
- Cross-cutting test plan (traceability) → `10-test-plan.md`
- Content assets & sample data → `11-content-assets.md`

## Definition of Done (applies to all epics)
- [ ] Tests define behavior first; no untested logic merged
- [ ] Accessibility: focus visible, keyboard navigable, Axe clean or documented waivers
- [ ] Design: all styles via tokens; no raw hex/rgb/px
- [ ] Privacy: no raw PII persisted; derived-only storage
- [ ] Types: no `any`; shared Zod schemas for client/server contracts
- [ ] Docs updated when behavior or interfaces change

