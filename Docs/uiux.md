# Sage UI/UX Spec (AI-Oriented)

Purpose: Unify brand, tokens, components, flows, and copy in a clear, machine-friendly format.

Version: 1.0
Owner: Product Design
Brand Codename: "Sage"

---

## 1. Brand Principles
- Wisdom: Depth over trends; signal authority.
- Serenity: Calm, uncluttered UX; reduce cognitive load.
- Craftsmanship: Emphasize quality, detail, human touch.
- Balance: Traditional aesthetics + modern usability.

---

## 2. Tone & Voice
- Wise: Authoritative, insightful, never preachy.
- Traditional: Elegant, timeless, restrained.
- Serene: Peaceful, minimal, spacious.
- Crafted: Deliberate, precise, intentional.
- Grounded: Stable, trustworthy, empathetic.

Do: short sentences, clear guidance, gentle reassurance.
Don’t: slang, hype, fear-based language, absolutes.

---

## 3. Visual Identity

### 3.1 Color Palette
- Primary.InkBlack: #1A1A1A
- Primary.AgedParchment: #F5F1E9
- Primary.RicePaperWhite: #FFFFFF
- Secondary.JadeGreen: #6A8B82
- Secondary.StoneGray: #8D8D8D
- Accent.CinnabarRed: #C94F3C
- Accent.ImperialGold: #B68B4D

Usage:
- Background.Base: AgedParchment
- Surface.Base: RicePaperWhite
- Text.Primary: InkBlack
- Border.Default: StoneGray
- Action.Primary: CinnabarRed
- Action.Secondary: JadeGreen
- Focus.Ring: ImperialGold

Accessibility:
- Minimum contrast: 4.5:1 for body, 3:1 for large text.
- Do not place CinnabarRed text on AgedParchment for body copy.

### 3.2 Typography
- Headings.Primary: "Cormorant Garamond", serif
- Body.UI: "Inter", "Source Sans Pro", system-ui, sans-serif
Mapping:
- H1–H3, blockquote: Headings.Primary
- Body, labels, inputs, buttons: Body.UI

### 3.3 Layout & Spacing
- Grid: 8pt system
- Spacing scale: 4, 8, 12, 16, 24, 32, 40, 48
- Container radius: 4px

### 3.4 Borders & Shadows
- Border.Default: 1px solid StoneGray
- Border.Emphasis: 1px solid InkBlack
- Shadow.Soft: 0px 4px 12px rgba(26,26,26,0.08)

### 3.5 Iconography & Imagery
- Icons: 1.5px line, rounded caps/joins; motifs: bamboo, scrolls, clouds, mountains; color: InkBlack/StoneGray.
- Imagery: serene landscapes, natural textures, crafted objects; warm, slightly desaturated; avoid loud saturation.

---

## 4. Design Tokens (Authoritative)

```json
{
  "color": {
    "inkBlack": "#1A1A1A",
    "agedParchment": "#F5F1E9",
    "riceWhite": "#FFFFFF",
    "jadeGreen": "#6A8B82",
    "stoneGray": "#8D8D8D",
    "cinnabarRed": "#C94F3C",
    "imperialGold": "#B68B4D"
  },
  "typography": {
    "heading": "Cormorant Garamond, serif",
    "body": "Inter, Source Sans Pro, system-ui, sans-serif"
  },
  "space": [4,8,12,16,24,32,40,48],
  "radius": { "sm": 4 },
  "border": {
    "default": "1px solid #8D8D8D",
    "emphasis": "1px solid #1A1A1A"
  },
  "shadow": {
    "soft": "0px 4px 12px rgba(26,26,26,0.08)"
  },
  "focus": {
    "ring": "0 0 0 2px #B68B4D"
  }
}
```

---

## 5. Components (Variants & States)

### 5.1 Buttons
- Variants:
  - Primary: bg=cinnabarRed, text=riceWhite, border=none
  - Secondary: bg=jadeGreen, text=riceWhite, border=none
  - Ghost: bg=transparent, text=inkBlack, border=1px inkBlack
- States:
  - Hover: ±6% luminance adjustment
  - Focus: focus.ring
  - Disabled: 60% opacity; no shadow; no hover

### 5.2 Cards
- Surface: riceWhite on agedParchment
- Shadow: shadow.soft; optional border.default
- Radius: radius.sm

### 5.3 Inputs
- Default: bg=riceWhite; border=border.default; label=body/inkBlack
- Focus: border=inkBlack or jadeGreen; focus.ring
- Error: border=cinnabarRed; help text in cinnabarRed

---

## 6. Product Flows (Deterministic)

### 6.1 Onboarding (ID: flow.onboarding)
Inputs:
- name.cn (required, Chinese characters only)
- birth.date (required)
- birth.time (optional)
- gender (optional/select)
UI:
- Background=agedParchment; Heading font=heading; Body font=body
Validation:
- name.cn: regex `^[\u4e00-\u9fff]+$`
- birth.date: valid ISO date; timezone-aware; store UTC
Accessibility:
- Present a 3-step progress indicator (Names → Birth Details → Snapshot Preview) with a polite `role=status` announcement on change.
- Link `FormField` label, help, and error copy via shared ids from `useFormFieldIds`; ensure hints remain in `aria-describedby` even when no error is shown.
Persist:
- Local encrypted store or backend profile
Success:
- Navigate → BaZi Forecast

### 6.2 BaZi Forecast (ID: flow.bazi)
Displays:
- Elements balance/imbalance (chart)
- Narrative: personality, present, future (yearly/monthly)
- Categories: career, health, wealth, personalGrowth, relationships
Actions:
- CTA: "Create Flow and Balance" → Feng Shui Guidance

### 6.3 Feng Shui Guidance (ID: flow.fengshui)
Purpose:
- Provide actionable steps by room to balance elements
Scope:
- Rooms: livingRoom, bedroom, kitchen, mainDoor
UI:
- Checklist items with skip/check; persist state
Exit:
- Link → Weekly Mantra & Daily Actions

### 6.4 Weekly Mantra & Daily Actions (ID: flow.daily)
Displays:
- weeklyMantra (header)
- dailyChecklist: element balance + life flow tasks
- endOfDayLog: text or emoji scale
Loop:
- endOfDayLog submits → stays in daily view; weeklyMantra updates weekly

### 6.5 Flow Diagram
```mermaid
flowchart TD
  A[Sign Up / Create Account] --> B[Onboarding]
  B -->|name.cn, birth.date, birth.time, gender| C[BaZi Forecast]
  C -->|Click Create Flow & Balance| D[Feng Shui Guidance]
  D --> E[Weekly Mantra & Daily Actions]
  E --> F[End-of-Day Flow Log]
  F --> E
```

---

## 7. Copy: "Sage" Explainers (First-Visit Only)
Rule:
- Show once per screen on first visit. Persist dismissal. Provide info icon "Sage’s Words" to revisit.

Keys and Text:
- onboarding:
  "To read the patterns of your destiny, I will need your name, your birth day, and, if you know it, the hour of your arrival. These are but keys to the chart of life. Rest easy — your secrets remain safe, for wisdom has no need to keep what is private."
- bazi:
  "I have consulted the Five Elements and traced their balance within you. What you see is a mirror, not a sentence. The stars guide, but they do not bind. Remember: you hold the power to shape your path and restore harmony where imbalance lies."
- fengshui:
  "The world around you is an echo of the world within. By arranging your home with care — the door, the room, the hearth — you invite balance to dwell beside you. A well-tended space nurtures a well-tended spirit."
- daily:
  "Flow is not found in grand leaps, but in the quiet steps of each day. Tend to these small acts, and over time, they will gather like streams into a river, carrying you toward harmony."

---

## 8. Accessibility & UX Rules
- Contrast: meet WCAG AA (4.5:1 body, 3:1 large)
- Focus: visible focus.ring on all interactive controls
- Keyboard: all flows navigable via keyboard; logical tab order
- Motion: avoid excessive animation; respect reduced motion
- Language: concise labels; clear error messages; no ambiguity

---

## 9. Internationalization & Data
- Chinese name: characters only; preserve exact form
- Dates: ISO-8601; timezone-aware; store UTC; render local
- Birth time: optional; if missing, default analysis path
- Privacy: store minimal PII; explain usage; allow deletion

---

## 10. Implementation Notes
- State persistence: checklists and explainer-dismissals stored per user
- Theming: tokens are single source of truth (Section 4)
- Charts: use accessible color assignments with text alternatives

---

## 11. QA Acceptance Criteria (High-Level)
- Colors and typography match tokens exactly
- Buttons show correct hover/focus/disabled styles
- Onboarding enforces validation rules and routes to BaZi
- BaZi shows elements, narratives, and categories
- Feng Shui shows room-based checklist and saves state
- Daily view shows mantra, actions, and end-of-day log; loop works
- Explainers show once per screen; info icon reveals on demand

---

## 12. Appendix: Token Summary (YAML)

```yaml
brand: Sage
tokens:
  color:
    inkBlack: "#1A1A1A"
    agedParchment: "#F5F1E9"
    riceWhite: "#FFFFFF"
    jadeGreen: "#6A8B82"
    stoneGray: "#8D8D8D"
    cinnabarRed: "#C94F3C"
    imperialGold: "#B68B4D"
  typography:
    heading: "Cormorant Garamond, serif"
    body: "Inter, Source Sans Pro, system-ui, sans-serif"
  space: [4,8,12,16,24,32,40,48]
  radius:
    sm: 4
  border:
    default: "1px solid #8D8D8D"
    emphasis: "1px solid #1A1A1A"
  shadow:
    soft: "0px 4px 12px rgba(26,26,26,0.08)"
  focus:
    ring: "0 0 0 2px #B68B4D"
flows:
  - id: flow.onboarding
    inputs: [name.cn, birth.date, birth.time?, gender?]
    next: flow.bazi
  - id: flow.bazi
    actions: [cta.createFlowAndBalance]
    next: flow.fengshui
  - id: flow.fengshui
    rooms: [livingRoom, bedroom, kitchen, mainDoor]
    next: flow.daily
  - id: flow.daily
    fields: [weeklyMantra, dailyChecklist, endOfDayLog]
```
