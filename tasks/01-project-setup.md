# Flowify — Project Setup & Quality Gates

Status: Done

Source: `Docs/PRD.md`, `Docs/Architecture.md`, `agent.md`, repo state as-of this commit.

This doc defines a minimal, repeatable setup and the baseline quality gates for local dev and CI. It reflects the current repo (Vite + React + Convex in `app/`) and notes the planned alignment with the Architecture (Next.js App Router) to be handled in a later epic.

## Prerequisites
- Node: 20.x LTS (use `nvm` or `fnm`) — required by Vite/Convex.
- npm: 10.x (repo uses npm with `package-lock.json`).
- Convex CLI: `npm i -g convex` — for local backend and schema dev.
- Clerk: Dev instance + JWT template named `convex`.
- Git: main branch protected; conventional commits recommended.

## Repo Layout (current)
- `app/` — Vite + React frontend and Convex backend (dev scripts live here).
- `app/convex` — Convex schema, functions, and auth config.
- `app/.env.local` — runtime env for Clerk + Convex (local and dev cloud).
- `Docs/` — architecture, PRD, and UI/UX references.
- `tasks/` — this TDD plan.

Note: Architecture targets Next.js App Router. Migration plan will be tracked separately; keep current Vite app running for engine and backend work.

## Environment Variables
Create or update `app/.env.local` with your values (example below). Do not commit secrets. Note: Vite only exposes variables prefixed with `VITE_` to the frontend.

```
# clerk (server-side)
CLERK_JWT_ISSUER_DOMAIN=<your-clerk-jwt-issuer-domain>
CLERK_SECRET_KEY=<your-secret-key>

# frontend (vite-exposed)
VITE_CLERK_PUBLISHABLE_KEY=<your-publishable-key>
VITE_CONVEX_URL=http://127.0.0.1:4334 # convex dev default

# convex cloud (optional for local-only dev)
CONVEX_DEPLOYMENT=dev:<team-project-slug>
CONVEX_URL=https://<your-project>.convex.cloud
```

- Clerk: Configure a JWT template named `convex`; copy issuer domain to `CLERK_JWT_ISSUER_DOMAIN`.
- Convex: Use the dashboard to copy `CONVEX_URL`. `CONVEX_DEPLOYMENT` can be omitted for purely local dev.

Clerk/Convex setup steps:
- In Clerk dashboard: Create a JWT template named `convex` and note the issuer domain.
- In Convex dashboard: Create or open your project and copy the `CONVEX_URL`.
- Set values in `app/.env.local` (use `app/.env.example` as reference). Frontend must use `VITE_*` keys.
- Ensure `app/convex/auth.config.ts` uses `process.env.CLERK_JWT_ISSUER_DOMAIN`.

## Install
Run installs at the root (if needed) and inside `app/`.

- Root: `npm install`
- App: `cd app && npm install`

## Local Development
From `app/`:
- `npm run dev` — runs Vite frontend and `convex dev` in parallel.
- `npm run dev:frontend` — Vite only.
- `npm run dev:backend` — Convex dev server only.

Auth config points to `process.env.CLERK_JWT_ISSUER_DOMAIN` in `app/convex/auth.config.ts`. Ensure `.env.local` is present before starting.

## Quality Gates (baseline)
- Typecheck: `cd app && npm run lint` (includes `tsc`).
- Lint: ESLint is configured in `app/eslint.config.js`.
- Formatting: Prettier present; run `npx prettier . --check` (or integrate later via scripts).
- Build: `cd app && npm run build`.

## Tests
- Unit: Vitest with jsdom and Testing Library.
- E2E: Playwright.

Scaffolded in `app/`:
- `vitest.config.ts` with jsdom env + coverage.
- `src/setupTests.ts` registering `@testing-library/jest-dom`.
- `src/App.test.tsx` simple render test with minimal mocks.
- `playwright.config.ts` and `e2e/smoke.spec.ts` for a basic smoke run.

Scripts (in `app/package.json`):
- `test`: run unit tests once.
- `test:watch`: watch mode.
- `coverage`: generate text + lcov.
- `e2e`: run Playwright in headed mode.
- `e2e:headless`: run Playwright in CI.

## CI Outline (to add in 09-error-resilience-ci.md)
- Implemented as `.github/workflows/ci.yml`:
  - Node 20, cache npm; `cd app` then install.
  - `npm run lint`, `npm test -- --run`, `npm run build`.
  - `npx playwright install --with-deps` then `npm run e2e:headless`.

Badge-up later if desired; keep CI minimal and fast.

## Privacy & Security Invariants
- No raw PII persisted (name, date/time/timezone); only derived snapshots.
- Secrets stay in `.env.local` and CI secrets store; never in code or VCS.
- Access control via Clerk session in Convex; scope all reads/writes by `userId`.

## Troubleshooting
- Convex auth errors: verify `CLERK_JWT_ISSUER_DOMAIN` matches your Clerk JWT template and `applicationID: "convex"` in `app/convex/auth.config.ts`.
- Convex connection: ensure `CONVEX_URL` matches the target deployment, or run local only without it.
- Vite port in use: stop other dev servers or change the port with `vite --port 5174`.

## Pre-commit Hooks
- Added `.husky/pre-commit` to run lint and unit tests before commit.
- Enable hooks locally:
  - One-time: `git config core.hooksPath .husky`
  - Or install Husky: `npm pkg set scripts.prepare="husky" && npx husky init` (runs at root)

Hook runs: `cd app && npm run lint && npm run test -- --run`.

## Environment Hygiene
- Added `app/.env.example` with placeholders; copy to `.env.local` and fill real values.
- `app/.gitignore` already ignores `*.local`.

## Node Version Pinning
- Added `.nvmrc` at repo root to 20.x.
- Also set `engines.node` in `app/package.json`.

## Smoke Checks
After setup:
- `cd app && npm run dev` → open http://localhost:5173
- Verify header shows “Convex + React + Clerk”.
- With Clerk signed in, click “Add a random number” and see numbers list update.
- CI should pass on PR: lint, unit tests, build, e2e smoke.

## Next (tracked in epics)
- Plan/execute migration to Next.js App Router while keeping Convex backend intact.

**Definition of Done (applies here)**
- Typecheck/lint/build scripts run clean locally.
- Env documented and reproducible with private keys.
- No untested logic merged; tests define behavior once runner is selected.
- Docs updated for any behavioral or interface change.
