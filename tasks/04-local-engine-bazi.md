# 04 — Local Engine: BaZi (Zi Ping) + Chinese Name Analysis (TDD)

Status: v1 Implemented (tests green); follow-ups below

Source: `Docs/Architecture.md §1, §3, §5–§6`, `Docs/PRD.md §6`, `Docs/uiux.md §6`

Goal: Compute the Derived Snapshot entirely on-device. Raw inputs (name, date, time, timezone) must never be persisted or sent to the server. The snapshot drives AI actions and UI.

Scope & Invariants:
- Local-only computation in `app/src/lib/bazi-engine/*` with no external network calls.
- Deterministic across timezones (UTC canonicalization); hour pillar uses UTC hour.
- Stroke counts use Kangxi dictionary (subset included); expand over time and document simplified-form caveats.
- If birth time is missing, compute without hour pillar and set `accuracy: 'partial'`.

---

## Data Contracts
- [x] Testcase: Zod schema for `DerivedSnapshot` validates structure and ranges
  - Expect keys: `pillars`, `dayMaster`, `elementScores`, `imbalanceSummary`, `nameAnalysis`, `accuracy`
  - Ranges: `elementScores.*` ∈ [0, 100]; arrays sized appropriately
- [x] Code: `app/src/lib/zod-schemas/derived.ts`
- [x] Test: Schema test with valid/invalid fixtures
- [x] Refactor: Narrow numeric ranges/types; `readonly` structs where possible
- [x] Test: Re-run

Target schema (reference shape):
```ts
// app/src/lib/zod-schemas/derived.ts
import { z } from 'zod'

export const Element = z.enum(['wood','fire','earth','metal','water'])
export const Accuracy = z.enum(['full','partial'])
export const Stem = z.enum(['Jia','Yi','Bing','Ding','Wu','Ji','Geng','Xin','Ren','Gui'])
export const Branch = z.enum(['Zi','Chou','Yin','Mao','Chen','Si','Wu','Wei','Shen','You','Xu','Hai'])

export const Pillar = z.object({
  stem: Stem,
  branch: Branch,
  hiddenStems: z.array(Stem).min(0).max(3),
})

export const NameGrid = z.object({
  tiange: z.number().int().positive(),
  dige: z.number().int().positive(),
  renge: z.number().int().positive(),
  waige: z.number().int().positive(),
  zongge: z.number().int().positive(),
  elementFromGrids: z.object({
    wood: z.number().int().nonnegative(),
    fire: z.number().int().nonnegative(),
    earth: z.number().int().nonnegative(),
    metal: z.number().int().nonnegative(),
    water: z.number().int().nonnegative(),
  }),
  auspicious: z.object({
    tiange: z.boolean(),
    dige: z.boolean(),
    renge: z.boolean(),
    waige: z.boolean(),
    zongge: z.boolean(),
  }),
})

export const DerivedSnapshot = z.object({
  pillars: z.object({
    year: Pillar,
    month: Pillar,
    day: Pillar,
    hour: Pillar.optional(),
  }),
  dayMaster: Stem,
  elementScores: z.object({
    wood: z.number().min(0).max(100),
    fire: z.number().min(0).max(100),
    earth: z.number().min(0).max(100),
    metal: z.number().min(0).max(100),
    water: z.number().min(0).max(100),
  }),
  imbalanceSummary: z.object({
    dominant: z.array(Element).max(2),
    lacking: z.array(Element).max(2),
    comment: z.string().default(''),
  }),
  nameAnalysis: NameGrid,
  accuracy: Accuracy,
})

export type DerivedSnapshot = z.infer<typeof DerivedSnapshot>
```

Invalid fixture examples to include:
- Missing `pillars.day` or `dayMaster`
- `elementScores` exceeding bounds or not summing ~100 (±10 tolerance)
- `nameAnalysis` with negative strokes

---

## Name Analysis (五格剖象法)
- [x] Testcase: Stroke counts produce expected grid (Tiange, Dige, Renge, Waige, Zongge)
  - Provide fixtures: several names with known Kangxi stroke counts; include single-character given name and double-character given name; include compound surname option
  - Validate Unicode: input must match `^[\u4e00-\u9fff]+$`
- [x] Code: `app/src/lib/bazi-engine/nameAnalysis.ts`
- [x] Test: Unit tests for parsing + mapping; Unicode handling preserved
- [x] Refactor: Expand table-driven stroke dictionary; document exceptions
- [x] Test: Re-run

Implementation notes:
- Input model: `analyzeName({ fullName: string, options?: { surnameLength?: 1|2 }})`
- Stroke lookup: `app/src/lib/bazi-engine/data/kangxi-strokes.ts` delegates to a provider chain (overrides → in-memory base → bundled Unihan). Unknown chars throw `ERR_UNKNOWN_CHAR` until Unihan is preloaded; callers may `preloadUnihan()` or retry once on that error.
- Grid formulas (common Wuge rules):
  - Tiange (天格) = surname total + 1
  - Renge (人格) = last surname char + first given char
  - Dige (地格) = given name total (+1 if single given character)
  - Waige (外格) = sum of “outer” leftover chars (+1; for 1–1 format, Waige=2)
  - Zongge (总格) = total strokes of full name (no +1)
- Five elements from grid numbers by last digit:
  - 1,2 → Wood; 3,4 → Fire; 5,6 → Earth; 7,8 → Metal; 9,0 → Water
- Auspiciousness: table-driven boolean per grid number (documented source and caveats). Keep boolean only; narratives are AI-generated later.

Fixtures to include (examples; fill expected numbers from Kangxi reference used):
```ts
// Li Bai: 李白 (surnameLength=1)
// Wang Xiaobo: 王小波 (surnameLength=1)
// Ouyang Xiu: 欧阳修 (surnameLength=2)
```

---

## Zi Ping Computation
- [x] Testcase: Golden fixtures (6 birth datetimes) with expected stems/branches
  - Current: basic determinism + accuracy tests implemented; goldens pending
  - Expect: missing time omits hour pillar and sets `accuracy: 'partial'`
- [x] Code: `app/src/lib/bazi-engine/ziPing.ts`
  - Year pillar flips at 立春 (approximation), month pillar via 节气 boundaries, day pillar via JDN mapping, hour via UTC hour
- [x] Test: Determinism and hour/full vs partial
- [x] Refactor: Separate calendar helpers → `data/solarTermsApprox.ts`
- [x] Test: Re-run

Implementation notes:
- Inputs: `{ iso: string /* ISO-8601 */, timezone: string /* IANA */, hasTime?: boolean }`
- Algorithm outline (deterministic; no external services):
  1) Convert input to UTC instant; use UTC hour to select hour branch.
  2) Compute sexagenary day index from a fixed epoch (e.g., known 甲子 day) using Julian Day Number arithmetic.
  3) Derive Year Pillar from solar year (adjusting at 立春/Lìchūn) and sexagenary cycle.
  4) Derive Month Pillar from solar month within the 24 solar terms (节气). Approximate by term boundaries; document approximation and test with goldens.
  5) Derive Day Pillar from day index. Derive Hour Pillar from day stem + hour branch (时辰 two-hour blocks, 子时 spans 23:00–00:59; handle boundary rule explicitly).
  6) Hidden stems: table per branch (0–3 hidden stems; e.g., 寅: 甲丙戊; 亥: 壬甲 etc.).
  7) Day Master = Day pillar stem (e.g., 甲/乙/丙/…/癸) mapped to enum `Stem`.
- Tables (in `app/src/lib/bazi-engine/data/*`):
  - `stems.ts`, `branches.ts`, `branchHiddenStems.ts`, `solarTermsApprox.ts`
- Hour branch rule: use UTC hour; 子时 spans 23:00–00:59.

---

## Element Scoring Model
- [x] Testcase: Element scores are normalized and stable (sum ≈ 100)
- [x] Code: `app/src/lib/bazi-engine/scoring.ts`
- [x] Test: Covered via snapshot composer tests
- [x] Refactor: Extract/document weight constants further
- [x] Test: Re-run

Scoring proposal (transparent and adjustable):
- Contributions:
  - Main stems (year, month, day, hour): weight 3 each
  - Branch main hidden stem: weight 2; secondary/tertiary hidden stems: weight 1
  - Seasonal boost: add +k to the element(s) dominant in the month branch (e.g., 寅/卯 → Wood); default k=2–4
- Relationships (optional second-order tuning):
  - 同气 (same element) and 生我 (producing me) slightly boost Day Master’s stability
  - 克我 (controlling me) and 我克 (I control) slightly penalize
- Normalize: scale to 0–100 per element; snapshot stores integers
- Output also includes `imbalanceSummary` listing up to two dominant and two lacking elements; `comment` can be empty (narratives generated by AI later).

---

## Derived Snapshot Composer
- [x] Testcase: Composes `ziPing` + `nameAnalysis` → `DerivedSnapshot`
- [x] Code: `app/src/lib/bazi-engine/snapshot.ts`
- [x] Test: Valid snapshot per Zod; privacy invariant (no raw input present)
- [x] Refactor: Memoize and cache snapshot client-side only (e.g., in-memory or optional encrypted localStorage)
- [x] Test: Re-run

API surface:
```ts
export type SnapshotInput = {
  name: string
  birthISODate: string  // YYYY-MM-DD
  birthISOTime?: string // HH:mm or HH:mm:ss (optional)
  timezone: string      // IANA
  options?: { surnameLength?: 1|2 }
}

export function computeDerivedSnapshot(input: SnapshotInput): DerivedSnapshot
```

Privacy guard: the function returns only derived data; do not expose raw `name`, date, or time outside the caller’s scope.

---

## Privacy Guards
- [x] Testcase: Attempt to persist raw inputs should fail at type level

- [x] Code: Only expose derived types to server/API calls; annotate exported public functions to accept/return derived types only
- [x] Test: Type tests (tsd) + runtime guard (dev-only `process.env.NODE_ENV!=='production'`)
- [x] Refactor: Document invariant in code comments and onboarding UI copy
- [x] Test: Re-run

Suggested patterns:
- Export `DerivedSnapshot` and narrow DTOs for server calls, never raw inputs.
- In Convex layer, accept `DerivedSnapshot` only; reject objects containing `name` or birth details.

---

## Fixtures (Golden Data)
- [x] Prepare six birth datetimes spanning different months and hour boundaries; include one without time.
- [x] Add expected stems/branches/dayMaster/element scores and assert against them.
- [x] Seed file: `app/src/lib/bazi-engine/__fixtures__/golden.ts` (inputs scaffolded)
- [ ] Document external ground truth used to derive the goldens.

Example structure:
```ts
export const GOLDENS = [
  {
    label: 'Case A: 1990-02-04T23:30+08:00',
    input: { iso: '1990-02-04T15:30:00Z', timezone: 'Asia/Shanghai' },
    expected: {
      dayMaster: 'Jia',
      pillars: { /* year/month/day/hour stems/branches */ },
      accuracy: 'full',
      elementScores: { wood: 24, fire: 18, earth: 20, metal: 22, water: 16 },
    },
  },
  // … five more
]
```

---

## Repo Layout (Engine)
- `app/src/lib/bazi-engine/`
  - `data/` — constant tables (stems, branches, hidden stems, solar terms, stroke dict)
  - `nameAnalysis.ts` — 五格 grid + element and auspiciousness mapping
  - `ziPing.ts` — pillars + day master
  - `scoring.ts` — five-element scoring model
  - `snapshot.ts` — composer exposing `computeDerivedSnapshot`
  - `__tests__/` — unit tests (Vitest); fixtures under `__fixtures__/`
- `app/src/lib/zod-schemas/derived.ts` — DerivedSnapshot schema

Testing harness:
- Unit: Vitest (`app/vitest.config.ts` already present); keep tests fast and deterministic; set explicit timeouts.
- E2E (later): smoke verifies snapshot renders and does not leak inputs.

---

## Deliverables
- [x] Zod schemas for derived types
- [x] Name analysis + Zi Ping implementation (solar-term/JDN approximations)
- [x] Scoring model with normalization and imbalance summary
- [x] Golden fixtures and regression tests
- [x] Privacy invariants enforced (types + runtime)

---

## UI Integration (Onboarding)
- [x] First-visit explainer (local-only persistence for now):
  - Component: `app/src/components/patterns/Explainer.tsx` (storageKey: `explainer:onboarding:v1`)
  - Copy from PRD/uiux onboarding “Sage’s Words”
- [x] Onboarding form with live local snapshot preview and accuracy badge:
  - Component: `app/src/components/onboarding/Onboarding.tsx`
  - Fields: Chinese name, birth date, optional time, timezone, surname length
  - Calls `computeDerivedSnapshot()` on change and “Preview”
  - Shows day master, stem–branch pillars, element scores; accuracy: `full|partial`
- [x] Wired into app for authenticated users: `app/src/App.tsx`

Follow-ups:
- Replace localStorage explainer dismissal with Convex preferences once backend functions land (Task 05).
- Add a small tokenized bar visualization for element scores.

---

## Kangxi Stroke Data (Unihan Integration; TDD)
- [x] Testcase: Unknown character resolved via Unihan dataset (e.g., 梁 → 11)
  - Given: name containing a char not in base map (梁)
  - Expect: `analyzeName` succeeds after provider loads Unihan data and returns correct grids
- [x] Testcase: Simplified → Traditional mapping (e.g., 欧 → 歐=15, 阳 → 陽=17)
  - Expect: counts follow traditional Kangxi convention; results stable and offline
- [x] Testcase: Unknown after Unihan still throws `ERR_UNKNOWN_CHAR`
- [x] Testcase: User override persists locally and is applied on subsequent runs
- [x] Code: Introduce `StrokeProvider` chain with lazy-loaded Unihan bundle
  - Providers in precedence order: `OverridesProvider` (local only) → `InMemoryProvider` (current small map) → `BundledUnihanProvider` (dynamic import JSON)
  - Update `getStroke(c)` to delegate through provider chain; keep API stable
- [x] Data: Add `unihan-strokes.json` bundle (prebuilt artifact, no runtime network)
  - Fields: `{ total, kangxi?, tradOf?, simpOf? }` per char; slice U+4E00–U+9FFF
  - Source documented in repo (`Docs/Architecture.md` / data appendix)
- [x] Script: Add offline build script to generate `unihan-strokes.json` from Unihan files
  - Keep generated artifact checked in for deterministic behavior
- [x] Privacy: Assert no network calls at runtime; lookups are on-device only
- [x] Docs: Document rule — prefer traditional-form Kangxi counts; list known exceptions
- [x] Test: Re-run

Implementation notes:
- API remains `getStroke(c: string): number` for engine callers.
- Lazy-load Unihan JSON on first miss to minimize initial bundle size.
- Cache hits in memory; optionally memoize unknowns to avoid repeated lookups.
- User overrides stored in local-only storage (e.g., localStorage/IndexedDB) guarded by environment.

---

### Test Plan (TDD)
- [x] Unit tests file: `app/src/lib/bazi-engine/__tests__/strokes.provider.test.ts`
  - [x] Miss falls back to Unihan: when base map lacks `梁`, `getStroke('梁')` resolves to 11 after Unihan bundle loads; subsequent calls are fast (no re-load).
  - [x] Simplified → Traditional mapping: `getStroke('欧')===15` (歐), `getStroke('阳')===17` (陽). Mapping should be deterministic and offline.
  - [x] Unknown after all providers: pick a rare char not present in the bundle slice; expect `UnknownCharacterError` with `code==='ERR_UNKNOWN_CHAR'` and `.char` set.
  - [x] Overrides precedence: `setStrokeOverride('李', 9)` forces `getStroke('李')===9`, then `clearStrokeOverrides()` restores original.
  - [x] Privacy guard: stub `globalThis.fetch` (if present) and assert not called during lookups; loading uses dynamic import of the bundled JSON only.
  - [x] Lazy-load once: ensure Unihan JSON loads at most once across multiple preloads.

Suggested test techniques:
- Export a loader function to enable mocking: `export const loadUnihan = async () => (await import('../data/unihan-strokes.json')).default as UnihanBundle`.
- In tests: `vi.spyOn(provider, 'loadUnihan').mockResolvedValue(mockBundle)` to avoid bringing the large JSON into the test process.
- Provide a small `mockBundle` with entries for `梁`, `歐`, `陽` and a couple of control chars.

---

### Provider Design
- File: `app/src/lib/bazi-engine/data/strokeProviders.ts`
- Interface:
  ```ts
  export interface StrokeProvider {
    get: (c: string) => number | undefined | Promise<number | undefined>
    warm?: () => void | Promise<void>
  }
  ```
- Providers:
  - `OverridesProvider`: reads/writes a local overrides map; highest precedence.
  - `InMemoryProvider`: current `KANGXI_STROKES` small table; synchronous.
  - `BundledUnihanProvider`: lazy loads `unihan-strokes.json` on first use; caches in memory; supports simplified↔traditional resolution.
- Orchestrator:
  - `getStroke(c: string): number` tries providers in precedence order; supports async under the hood by snapshotting a sync cache after first async resolve. Keep the external API sync by: on miss, trigger async warm/load and throw once, then subsequent call returns value; or expose `ensureStroke(c)` async for internal pre-warming. Simpler: keep `getStroke` async in provider file and add a thin sync wrapper in `kangxi-strokes.ts` that throws `ERR_UNKNOWN_CHAR` until data is available, while `analyzeName` path preloads via `preloadUnihan()`.
  - Export helpers: `preloadUnihan(): Promise<void>`, `setStrokeOverride(c: string, n: number)`, `clearStrokeOverrides()`.
- Back-compat:
  - Keep `app/src/lib/bazi-engine/data/kangxi-strokes.ts` exporting `getStroke` but internally delegate to the orchestrator and re-export `UnknownCharacterError`.

Precedence and caching rules:
- Overrides > InMemory > Unihan. Cache positive results in a `Map<string, number>`.
- If simplified form is found but only a traditional exists, map via `tradOf`/`simpOf` link and use the traditional’s `total`.
- Memoize misses to avoid repeated provider work during a single run.

---

### Unihan JSON Bundle
- Path: `app/src/lib/bazi-engine/data/unihan-strokes.json` (checked in; no runtime fetch).
- Shape (trimmed to what we need):
  ```json
  {
    "梁": { "total": 11 },
    "歐": { "total": 15, "simpOf": ["欧"] },
    "陽": { "total": 17, "simpOf": ["阳"] },
    "欧": { "tradOf": ["歐"] },
    "阳": { "tradOf": ["陽"] }
  }
  ```
- Rules:
  - Prefer traditional-form Kangxi counts. If only simplified is present, follow its `tradOf` to the traditional source.
  - Slice keys to U+4E00–U+9FFF to cap size; ignore compatibility ideographs to start.
- Size budget: target ≤ ~300KB gzipped. Consider numeric codepoint keys if needed for smaller JSON, but char keys are fine initially.

---

### Offline Build Script
- File: `scripts/build-unihan-strokes.ts`
- Inputs (placed under `third_party/unihan/`):
  - `Unihan_DictionaryLikeData.txt` (for `kTotalStrokes`)
  - `Unihan_RadicalStrokeCounts.txt` (for `kRSKangXi` if desired)
  - `Unihan_Variants.txt` (for `kTraditionalVariant` / `kSimplifiedVariant`)
- Output: `app/src/lib/bazi-engine/data/unihan-strokes.json`
- CLI: add `"build:unihan": "tsx scripts/build-unihan-strokes.ts"` and document placing Unihan files locally.
- Logic outline:
  1) Parse per-codepoint properties; keep only CJK Unified Ideographs range.
  2) Emit `{ total, kangxi?, tradOf?, simpOf? }` per char.
  3) Deduplicate variant links; ensure referential consistency (every simp points to a trad and vice-versa where applicable).
  4) Sort keys for stable diffs; write pretty JSON in dev and minified in CI.

---

### Storage for Overrides (Local-only)
- Browser: `localStorage` key `stroke-overrides:v1`, JSON `{ [char]: number }`.
- SSR/tests: fall back to an in-memory `Map`.
- API: `setStrokeOverride(char, count)`, `clearStrokeOverrides()`, `getStrokeOverride(char)`.

---

### Definition of Done
- All tests in `strokes.provider.test.ts` pass; no runtime network calls occur.
- `getStroke` remains stable for existing characters; new characters resolve via Unihan bundle.
- Simplified characters map to traditional counts consistently.
- Overrides persist locally and take precedence.
- Documentation updated (this file and `Docs/Architecture.md` data appendix) with the source and rules.

---

### Given Name Robustness (Simplified Names; TDD)
- [x] Testcase: 汉/漢 mapping resolves in given names with Kangxi count
  - Add tests: `getStroke('汉')` resolves after `preloadUnihan()`; `analyzeName({ fullName: '王汉', options:{surnameLength:1} })` succeeds and grids are numeric.
- [x] Testcase: Common simplified given-name chars resolve via traditional
  - Examples: 陈/陳, 张/張, 刘/劉, 赵/趙, 韩/韓 — add at least 3 to tests.
- [x] Testcase: Ambiguous mapping policy + override path
  - Example: 发 → 發/髮. Ensure deterministic selection per policy, and `setStrokeOverride('发', n)` can adjust.
 - [x] Code: Prefer Kangxi counts when available
  - Upgrade builder to parse `Unihan_RadicalStrokeCounts.txt` and compute a `kangxi` value from `kRSKangXi` + radical stroke counts (uses optional `third_party/unihan/kangxi_radical_strokes.json`; falls back to `total` if missing).
  - Emit `{ kangxi, total, tradOf?, simpOf? }`; provider already prefers `kangxi` over `total`.
- [x] Code: Deterministic variant selection policy
  - If simplified maps to multiple traditional forms, choose the first with `kangxi` defined; else first with `total`; document rule.
- [ ] UI: Preload strategy to avoid first-miss error
  - Option A: call `preloadUnihan()` once when the onboarding form mounts.
  - Option B: catch `ERR_UNKNOWN_CHAR` on analyze, call `preloadUnihan()`, and retry once.
- [ ] Docs: Document variant policy and Kangxi-preference rule; note fallback to `kTotalStrokes` when `kRSKangXi` unavailable.
- [x] Test: Re-run

---

### Unihan Comprehensive Bundle (Build & Scale)
- [x] Script: `scripts/fetch-unihan.sh` to download official Unihan files locally
  - Files: `Unihan_DictionaryLikeData.txt`, `Unihan_Variants.txt`, `Unihan_RadicalStrokeCounts.txt`
  - Output dir: `third_party/unihan/` (README included)
- [x] Build script enhanced to scale
  - Env flags: `UNIHAN_INCLUDE_EXT_A=1` to include Extension A; `MINIFY_JSON=1` to minify output
  - Optional file: `third_party/unihan/kangxi_radical_strokes.json` to compute Kangxi totals from `kRSKangXi`
  - Fallback: when `kangxi` not computable, use `total`
- [ ] Operator steps (run locally):
  - `npm --prefix app run fetch:unihan` (or `bash scripts/fetch-unihan.sh`)
  - `cd app && UNIHAN_INCLUDE_EXT_A=1 MINIFY_JSON=1 npm run build:unihan`
  - Commit `app/src/lib/bazi-engine/data/unihan-strokes.json`
