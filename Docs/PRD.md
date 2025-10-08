# Product Requirements Document (PRD)
### flowify – AI-Powered BaZi & Feng Shui Coach

---

## 1. Executive Summary
**flowify** is a mobile-first, AI-powered **BaZi & Feng Shui coach** that transforms ancient wisdom into **clear, actionable guidance** for modern users. It should have an ios/android and aweb version of it.

Using the **Zi Ping (子平法)** methodology of BaZi, Chinese name analysis, and practical Feng Shui principles, flowify provides:  
- Personalized forecasts (yearly, monthly, weekly).  
- Environmental adjustments for home/work balance.  
- Daily micro-tasks to restore elemental harmony.  

The system embodies the **Sage philosophy**: calm, wise, and actionable. It prioritizes **privacy** (raw data never stored, only derived charts saved) and **accessibility** (mobile-first webapp).  

---

## 2. Problem Statement
Most BaZi and Feng Shui tools today are:  
- **Opaque**: mystical or vague advice.  
- **Fragmented**: scattered calculators with no actionable path.  
- **Untrustworthy**: unclear privacy practices.  

**flowify** solves this by offering:  
- **Structured insights** across fixed categories (health, wealth, career, relationships, personal growth).  
- **Simple Feng Shui recos** limited to key areas of daily life (bedroom, entrance, study, living room, workstation).  
- **Privacy-first computation**, with raw birth data never persisted.  

---

## 3. Goals
- Deliver accurate **BaZi charts and Day Master** via Zi Ping.  
- Provide yearly, monthly, and weekly forecasts across 5 fixed categories.  
- Suggest **daily micro-tasks** (3–5 items, 5–20 min) aligned with weak elements.  
- Offer Feng Shui optimizations for home and work.  
- Build trust via **transparent privacy safeguards**.  
- Create a calm, uncluttered **UI guided by The Sage**.  

---

## 4. Non-Goals
- No medical, financial, or psychological advice.  
- No advanced Feng Shui (e.g., floorplans, compass overlays).  
- No heavy personalization (tasks = element-based, not lifestyle-based).  
- No analytics or tracking of user behavior in v1.  
- No monetization in MVP (free-only).  

---

## 5. Target Users
- **Self-optimizers** seeking structured guidance (not vague mysticism).  
- **Beginners/intermediates** in BaZi/Feng Shui.  
- **Privacy-conscious** users (derived-only storage).  
- **Mobile-first** users (responsive webapp).  

---

## 6. Core Features

### Onboarding & Chart Generation
- Input: Chinese name (required, characters only), birthday (required), birthtime (optional, ⚠️ lower accuracy warning). Timezone/gender optional.  
- Validation: Ensure correct Chinese characters.  
- Zi Ping computation → Day Master, 5-element balance/imbalance.  
- Name analysis via 五格剖象法 (strokes).  
- **Data saved:** derived chart + element summary only.  

### Forecasts
- **Yearly, monthly, weekly** outlooks.  
- Structured JSON across 5 categories:  
  - Health  
  - Wealth  
  - Career  
  - Relationships  
  - Personal Growth  
- Each includes opportunities, risks, do’s/don’ts.  
 - For weekly/monthly, each category also lists 2–4 "likely events" with a chance percentage (0–100%) for the period. These are phrased as plausible tendencies, not guarantees.  

#### Overview (LLM)
- Forecast page includes an AI-generated Overview summarizing element dynamics using the user's Day Master, pillars, and element scores.
- The summary ends with a "Name influence:" sentence that explains how the Chinese name’s element balance (五格剖象) enhances or stabilizes the overall flow.
- Output shape: `{ summary: string, cards: [{ category, headline, insight }] × 5 }` with fixed categories.

### Feng Shui Optimizer
- Focused on **bedroom, entrance, study, living room, workstation**.  
- Input: direction (Compass API/manual), light, clutter.  
- Output: 6–10 prioritized recos + rationale (shown as “Why this helps”).  
 - LLM prompt conditions on the user's BaZi chart and name: Day Master, pillars, element score balance (dominant/lacking), and Chinese name element mix (五格剖象). Recos enhance weak elements (generating cycle) and temper excess (controlling cycle) in the specified areas with practical, reversible changes.  

### Daily Task Generator
- 3–5 micro-tasks (5–20 min).  
- Elemental cues with emojis: 🌱 Wood, 🔥 Fire, 🪨 Earth, ⚔️ Metal, 💧 Water.  
- Universal task pool, filtered by weak elements.  

### Dashboard
- **Today’s Flow**:  
  - Daily tasks  
  - Feng Shui nudge  
  - Weekly mantra/focus  
- Checkboxes to mark done/skipped.  
- End-of-day reflection log (“How did your flow feel today?”).  

### Sage Explainer Component
- Shown only once per new screen (persisted per user in Convex preferences, not localStorage).  
- Explains meaning in the **voice of The Sage**.  
- Accessible later via info icon.  

### Account Management
- Clerk login required.  
- Users must accept disclaimer (entertainment-only).  
- Delete account → full data purge.  

---

## 7. Technical Architecture
- **Frontend:** React (Vite) SPA, TailwindCSS, token-first UI primitives.  
- **Backend:** Convex (serverless DB & functions).  
- **Auth:** Clerk.  
- **AI Layer:** Gemini 2.5 Flash (forecasts, Feng Shui, tasks).  
- **Privacy:** Local-only BaZi computation (raw data not stored).  

---

## 8. Data Model (Convex)

**users**  
- clerkId, timezone?, preferences.explainersDismissed?  

**baziSnapshots**  
- userId, pillars, Day Master, element scores, imbalance summary, name analysis  

**forecasts**  
- userId, type (yearly/monthly/weekly), insights JSON, periodHash, createdAt  

**fengshuiRecos**  
- userId, locationType (bedroom, entrance, study, living, workstation), areasKey (sorted join of selected areas), recos JSON, createdAt  

**overviews**  
- userId, snapshotHash (hash of DerivedSnapshot), overview JSON, createdAt  

**dailyPlans**  
- userId, taskDate (YYYY-MM-DD, UTC), mantraOfTheDay?, createdAt  

**dailyTaskItems**  
- planId, userId, taskDate, text, elementEmoji, minutes, done, skipped, sortOrder, createdAt  

**logs**  
- userId, date, dailyReflection (text/emoji scale), createdAt, updatedAt  

---

## 9. LLM Prompts
- **BaZi Analyst**: Compute Day Master + element imbalances.  
- **Time Forecaster**: Map chart vs. time cycles → 5 categories.  
- **Feng Shui Coach**: Generate practical recos (6–10).  
- **Daily Planner**: Generate 3–5 micro-tasks w/ element emojis.  

**Outputs = strict JSON validated with Zod.**  

### Caching Rules
- Permanent caches:  
  - Feng Shui recos per `areasKey` (selected areas).  
  - Forecast Overview per `snapshotHash` (DerivedSnapshot).  
- Time-sensitive caches (timestamp-checked):  
  - Monthly Forecast: uses `periodHash` and only returns cache if `createdAt` falls within the requested month.  
  - Weekly Forecast: uses `periodHash` and only returns cache if `createdAt` falls within the requested ISO week.  
  - Daily Actionables: stored per `dailyPlans` keyed by `taskDate`; plans and tasks are reused when present.  

---

## 10. User Flows

### Onboarding
1. Sign in with Clerk → accept disclaimer.  
2. Input name, DOB, time, zone, gender.  
3. Local BaZi chart generated → preview shown.  
4. Derived snapshot saved.  
5. **Sage Explainer (first time):**  
   *"To chart your path, I will need your Chinese name and the date of your birth. If you know the hour, share it, for it sharpens the accuracy of the reading. Without it, I can still see the broad strokes of your destiny. What you give me is used only to draw the chart; nothing beyond that is kept."*  

---

### Forecasts
1. User selects timeframe (year/month/week).  
2. Gemini generates structured insights.  
3. **Sage Explainer (first time):**  
   *"Here you see the Five Elements that shape your nature. Where they are in balance, your path is steady. Where they are weak, challenges may arise. The forecasts you read—on health, wealth, career, growth, and relationships—are not commands, but guidance. They show the winds and tides, but it is you who steers the vessel."*  

---

### Feng Shui
1. User enters room/workstation data.  
2. Gemini generates prioritized recos.  
3. **Sage Explainer (first time):**  
   *"Your surroundings influence your flow as much as your inner state. Here, I will show you adjustments you can make in the bedroom, living room, kitchen, and at the door to your home. These changes strengthen what is weak and ease what is blocked, creating an environment where balance can return."*  

---

### Daily Flow
1. Dashboard → mantra, tasks, tip.  
2. User checks off tasks.  
3. End-of-day reflection logged.  
4. **Sage Explainer (first time):**  
   *"True harmony is not built in a single day. Each small task you complete—whether tending to your space, your health, or your relationships—adds a stone to the foundation of balance. Mark them as you go, and at day’s end, reflect on how your flow feels. In this way, small steps gather into lasting change."*  

---

### Account Deletion
- Settings → Delete Account → purge all data.  

---

## 11. Success Metrics
- ≥ 60% WAU complete ≥ 3 tasks/week.  
- ≥ 40% 4-week retention.  
- ≥ 80% positive feedback on recommendation clarity.  
- ≥ 70% of new users complete onboarding fully.  

---

## 12. Legal & Disclaimers
- Must accept disclaimer before first use.  
- Entertainment & self-exploration only.  
- Not medical, financial, or professional advice.  
- Privacy: raw birth data never stored.  
- Full purge on account deletion.  

---

## 13. Roadmap

**Phase 1 (MVP)**  
- Onboarding with Sage explainer  
- Local-only BaZi chart (Zi Ping, name analysis)  
- Weekly/monthly forecasts (UI + Convex actions)  
- Daily task generator (rules-based) + persist  
- Feng Shui recos for bedroom, entrance, study, living, workstation  

**Phase 2**  
- Yearly forecasts  
- Push notification nudges  
- Weekly reflection summary  

**Phase 3**  
- Advanced Feng Shui (floorplan overlays)  
- Read-only chart sharing  
- Personalization of daily tasks  

**Future Roadmap – Social Flow Graph**  
- Relationship mapping experience with an “ancient” themed social graph placing the user at the center and four quadrants for Romantic, Family, Work, and Social circles (single category per person, up to 25 relationships per category).  
- Relationship records stored as `relationships` table entries linking `users` directly (`targetUserId` when available, otherwise invite-only attributes), with optional `relationshipInvites` and `relationshipInsights` tables for guidance history; no separate contacts table and no timezone data stored.
- Category-specific power-dynamic tags: Family → parent/sibling/child/relative; Work → manager/coworker/teamMembers; Romantic/Social → no tags.
- Manual user-triggered guidance (“Get Guidance”) plus weekly forecast-triggered refreshes that translate BaZi compatibility into improvement notes and three element-aligned activities per relationship (no compatibility scores shown).
- Relationship onboarding modal for single additions (name, DOB YYYY-MM-DD, category, tag, optional email) and optional invites that may never convert but pre-link future accounts.
