# 11 — Content Assets and Sample Data (for TDD)

Source: `Docs/PRD.md §6–§12`, `Docs/uiux.md §7`, `Docs/Architecture.md §7`

Goal: Enumerate exact content and fixtures needed to make tests deterministic and implementation unambiguous.

## Copy & Legal
- [ ] Disclaimer (entertainment-only; no medical/financial/psychological advice)
- [ ] Sage Explainers (first-visit, stored per page key)
  - onboarding, bazi, fengshui, daily — text from PRD/uiux
- [ ] Form labels, helper texts, and error messages (concise, clear)
- [ ] Empty states (dashboard without tasks, no forecasts yet, etc.)
- [ ] Delete account confirmation copy

## UI Content
- [ ] Room list (fengshui scope): bedroom, entrance, study, living room (MVP)
- [ ] Forecast categories: health, wealth, career, relationships, personalGrowth
- [ ] Element emojis and mapping: 🌱 Wood, 🔥 Fire, 🪨 Earth, ⚔️ Metal, 💧 Water
- [ ] Validation messages for onboarding (regex and date rules)

## AI Prompt Scaffolds (Contracts)
- [ ] Overview prompt template → output schema (Zod)
- [ ] Forecast prompt template → categories, do/don’t, tone rules
- [ ] Feng Shui prompt template → 6–10 prioritized recos, rationale
- [ ] Daily tasks prompt template → 3–5 tasks, emojis, minutes 5–20
- [ ] Safety post-process: banned topics rewrite/remove rules

## Test Fixtures (Deterministic)
- [ ] Chinese names with known stroke counts
  - Examples: 王偉, 李娜, 陳晨, 劉洋, 張敏, 林峰
- [ ] Birth datetimes + timezones with expected Day Master & element scores
  - 6 golden samples covering edge TZ and missing-time path
- [ ] DerivedSnapshot examples (JSON) for each golden input
- [ ] AI stub outputs (valid/invalid) for all actions
  - Valid: conforms exactly to Zod
  - Invalid: missing fields, extra fields, wrong enums → used to test retries
- [ ] Convex seed documents for `dailyPlans` and `dailyTaskItems`

## Assets
- [ ] Icons: info, check, skip, reorder (line 1.5px, rounded)
- [ ] Images: subtle textures or brand background (optional)
- [ ] Fonts: Cormorant Garamond (headings), Inter (body)

## Acceptance for Content Readiness
- [ ] All copy files exist and referenced by components (no literals inline)
- [ ] All fixtures available under `test/fixtures` with clear naming
- [ ] All prompt templates committed under `convex/actions/prompts/`

