import { describe, it, expect, vi } from 'vitest'
import { generateFengShui } from '../lib/ai/fengshui'
import type { DerivedSnapshot } from '../lib/zod-schemas/derived'

const snapshot: DerivedSnapshot = {
  pillars: {
    year: { stem: 'Jia', branch: 'Zi', hiddenStems: ['Jia'] },
    month: { stem: 'Yi', branch: 'Chou', hiddenStems: ['Yi'] },
    day: { stem: 'Bing', branch: 'Yin', hiddenStems: ['Bing'] },
  },
  dayMaster: 'Jia',
  elementScores: { wood: 55, fire: 22, earth: 10, metal: 8, water: 6 },
  imbalanceSummary: { dominant: ['wood'], lacking: ['metal'], comment: '' },
  nameAnalysis: {
    tiange: 1,
    dige: 1,
    renge: 1,
    waige: 1,
    zongge: 1,
    elementFromGrids: { wood: 2, fire: 1, water: 1 },
    auspicious: { tiange: true, dige: true, renge: true, waige: true, zongge: true },
  },
  accuracy: 'partial',
}

describe('generateFengShui prompt builder', () => {
  it('includes premium partner, compass, and focus context in the prompt', async () => {
    const prompts: string[] = []
    const llm = vi.fn(async (prompt: string) => {
      prompts.push(prompt)
      return {
        recos: [
          { area: 'bedroom', action: 'Air out bedding daily', rationale: 'Fresh airflow supports Wood day master vitality.', priority: 1 },
          { area: 'living', action: 'Add warm lighting by sunset', rationale: 'Fire accents invite shared joy while balancing Metal weakness.', priority: 2 },
          { area: 'study', action: 'Place a jade plant near desk', rationale: 'Living Wood keeps ideas growing without overwhelming.', priority: 3 },
          { area: 'bedroom', action: 'Keep clutter off nightstands', rationale: 'Clear surfaces calm Wood excess for restful sleep.', priority: 4 },
          { area: 'living', action: 'Circle seating toward entrance', rationale: 'Welcoming layout channels qi to relationships focus.', priority: 5 },
          { area: 'study', action: 'Diffuse cedar oil weekly', rationale: 'Gentle scent grounds focus without overstimulating.', priority: 6 },
        ],
      }
    })

    await generateFengShui({
      derivedSnapshot: snapshot,
      areas: ['bedroom', 'living', 'study'],
      inputs: {
        plan: 'free',
        partner: {
          name: 'Alex Chen',
          birthdate: '1992-07-04',
          birthTime: '08:15',
          gender: 'male',
          timezone: 'Asia/Singapore',
        },
        rooms: [
          { area: 'bedroom', heading: 42, label: 'Primary' },
          { area: 'living', heading: 172 },
          { area: 'study', heading: 275 },
        ],
        focusAreas: ['career', 'health'],
        challenges: ['sleep', 'clutter'],
        notes: 'Prefer neutrals, sensitive to smell',
      },
      llm,
    })

    expect(llm).toHaveBeenCalledTimes(1)
    expect(prompts[0]).toMatchInlineSnapshot(`
"Return a strict JSON object of the form {\"recos\": [...]}; output JSON only (no markdown). Provide between 6 and 10 total recommendations tailored to these 4 areas.\nEach recommendation object must include the keys [\"area\",\"action\",\"rationale\",\"element\",\"priority\"] with unique integer priorities (1 = highest).\nUse \"area\" values exactly from: bedroom, living, study.\nSelected areas: Master Bedroom, Living Room, Study.\nThe \"element\" value must be an emoji from [🔥, 🌊, 🌬️, 🌍, 🪵]. Explain in the rationale how the action balances or enhances the BaZi profile (dominant vs lacking elements).\nBaZi snapshot:\n- Day Master: Jia\n- Year Pillar: Jia-Zi\n- Month Pillar: Yi-Chou\n- Day Pillar: Bing-Yin\n- Element scores: wood=55, fire=22, earth=10, metal=8, water=6\n- Dominant elements: wood\n- Lacking elements: metal\n- Name elements: wood=2, fire=1, water=1\nHome context:\n- Plan: free (partner details provided)\n- Focus priorities: career, health\n- Challenges: clutter, sleep\n- Notes: Prefer neutrals, sensitive to smell\n- Partner DOB: 1992-07-04\n- Compass rooms (heading° → direction):\n  - Master Bedroom (Primary) — 42° → North-East\n  - Living Room — 172° → South\n  - Study — 275° → West\nRequirements:\n- Use the BaZi snapshot (dayMaster, pillars, elementScores) to strengthen lacking elements and moderate dominant ones.\n- Return 6–10 recommendations covering the provided areas; each object must include {\"area\",\"action\",\"rationale\",\"element\",\"priority\"} with unique positive integer priorities (1 is highest).\n- The \"element\" must be a single emoji from [🔥, 🌊, 🌬️, 🌍, 🪵] representing the balancing element applied.\n- Rationale: 1–2 sentences referencing how the action balances or enhances the BaZi profile (name elements/dominant vs. lacking when relevant).\n- Keep actions practical and reversible (colors/materials, layout tweaks, plants, lighting, airflow, symbolic objects). No renovations, structural changes, or unsafe claims.\n- Safety: never include medical, financial, or legal advice."
    `)
  })

  it('appends the previous error message when retrying', async () => {
    const prompts: string[] = []
    let call = 0
    const longError = `Validation exploded: ${'a'.repeat(180)}`
    const MAX_LENGTH = 120
    const truncated = longError.length <= MAX_LENGTH ? longError : `${longError.slice(0, MAX_LENGTH - 3)}...`
    const llm = vi.fn(async (prompt: string) => {
      prompts.push(prompt)
      call += 1
      if (call === 1) {
        throw new Error(longError)
      }
      return {
        recos: [
          { area: 'bedroom', action: 'Air out bedding daily', rationale: 'Fresh airflow supports Wood day master vitality.', priority: 1 },
          { area: 'living', action: 'Add warm lighting by sunset', rationale: 'Fire accents invite shared joy while balancing Metal weakness.', priority: 2 },
          { area: 'study', action: 'Place a jade plant near desk', rationale: 'Living Wood keeps ideas growing without overwhelming.', priority: 3 },
          { area: 'bedroom', action: 'Keep clutter off nightstands', rationale: 'Clear surfaces calm Wood excess for restful sleep.', priority: 4 },
          { area: 'living', action: 'Circle seating toward entrance', rationale: 'Welcoming layout channels qi to relationships focus.', priority: 5 },
          { area: 'study', action: 'Diffuse cedar oil weekly', rationale: 'Gentle scent grounds focus without overstimulating.', priority: 6 },
        ],
      }
    })

    await generateFengShui({
      derivedSnapshot: snapshot,
      areas: ['bedroom', 'living', 'study'],
      inputs: {
        plan: 'free',
        rooms: [
          { area: 'bedroom', heading: 42 },
        ],
        focusAreas: ['career'],
        challenges: ['sleep'],
        notes: undefined,
      },
      llm,
      maxRetries: 1,
    })

    expect(prompts).toHaveLength(2)
    expect(prompts[0]).not.toContain('Previous error:')
    expect(prompts[1]).toContain(`Previous error: ${truncated}`)
    expect(prompts[1]).not.toContain(longError)
  })
})
