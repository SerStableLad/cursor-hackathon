# 03 — UI Primitives (shadcn/ui-aligned) (TDD)

Status: Done

Source: `Docs/uiux.md §5`, `Docs/Architecture.md §4`

Goal: Token-driven primitives with variants/states, fully accessible and tested.

## Button
- [x] Testcase: Renders variants (primary, secondary, ghost) with token styles
  - Expect: bg/text/border match tokens; hover ±6% luminance; focus ring; disabled opacity
- [x] Code: `components/ui/button.tsx` (props: `variant`, `size`, `disabled`)
- [x] Test: Unit tests for classes; Playwright for focus & hover
- [x] Refactor: Extract luminance helper using tokens
- [x] Test: Re-run

## Card
- [x] Testcase: Surface on agedParchment with soft shadow and radius
- [x] Code: `components/ui/card.tsx`
- [x] Test: Render snapshot + computed style assertions (E2E computed style)
- [x] Refactor: Slot structure (header/body/footer)
- [x] Test: Re-run

## Input (Text, Date, Time)
- [x] Testcase: Default, focus, error states; labels and help text
- [x] Code: `components/ui/input.tsx`; `FormField` wrapper
- [x] Test: a11y roles/labels; focus ring present; error styling (E2E focus)
- [x] Refactor: Mask/date helpers
- [x] Test: Re-run

## Select
- [x] Testcase: Keyboard navigable; ARIA-compliant; focus ring
- [x] Code: `components/ui/select.tsx`
- [x] Test: Keyboard e2e; value change events
- [x] Refactor: Portal layering and scroll lock (native select - not applicable)
- [x] Test: Re-run

## Checkbox
- [ ] Testcase: Toggle works with label click; focus ring visible
- [x] Code: `components/ui/checkbox.tsx`
- [x] Test: a11y and state sync
- [x] Refactor: Indeterminate support (for list parents)
- [x] Test: Re-run

## Modal/Dialog
- [x] Testcase: Trap focus, ESC close, backdrop click opt-in
- [x] Code: `components/ui/modal.tsx`
- [x] Test: E2E focus trap; ARIA roles
- [x] Refactor: Size/variant tokens
- [x] Test: Re-run

## Tabs
- [x] Testcase: Arrow key navigation; tabpanel semantics
- [x] Code: `components/ui/tabs.tsx`
- [x] Test: E2E keyboard behavior
- [x] Refactor: Lazy mounting
- [x] Test: Re-run

## Badge
- [x] Testcase: Variants and contrast checks
- [x] Code: `components/ui/badge.tsx`
- [x] Test: Visual and contrast util
- [x] Refactor: Hollow/filled variants
- [x] Test: Re-run

## Deliverables
- [x] Token-compliant primitives with exhaustive tests (unit + a11y/e2e)
- [ ] Storybook optional (if approved) for visual review
