import { describe, it, expect, vi } from 'vitest'
import { generateFengShui } from '../lib/ai/fengshui'
import type { DerivedSnapshot } from '../lib/zod-schemas/derived'

const snapshot: DerivedSnapshot = {
  dayMaster: 'Jia',
  pillars: {
    year: { stem: 'Jia', branch: 'Zi' },
    month: { stem: 'Yi', branch: 'Chou' },
    day: { stem: 'Bing', branch: 'Yin' },
  },
  elementScores: { wood: 55, fire: 22, earth: 10, metal: 8, water: 6 },
  imbalanceSummary: { dominant: ['wood'], lacking: ['metal'], comment: 'Wood is very strong, Metal is weak.' },
  nameAnalysis: { elementFromGrids: { wood: 2, fire: 1, water: 1 } },
  accuracy: 'full',
}

describe('generateFengShui v2 prompt builder', () => {
  it('includes BaZi snapshot, partner DOB, compass summary, and element instructions', async () => {
    const prompts: string[] = []
    const llm = vi.fn(async (prompt: string) => {
      prompts.push(prompt)
      return {
        recos: [
          { area: 'entrance', action: 'Add warm lanterns', rationale: 'Invites Fire to welcome Metal support.', priority: 1, element: '🔥' },
          { area: 'bedroom', action: 'Place a jade plant', rationale: 'Wood nourishes stagnant qi gently.', priority: 2, element: '🪵' },
          { area: 'kitchen', action: 'Keep copper utensils visible', rationale: 'Metal presence tempers Wood excess.', priority: 3, element: '🌬️' },
          { area: 'study', action: 'Diffuse cedar oil', rationale: 'Wood scents sharpen focus.', priority: 4, element: '🪵' },
          { area: 'entrance', action: 'Lay an earth-toned rug', rationale: 'Earth grounds incoming qi.', priority: 5, element: '🌍' },
          { area: 'kitchen', action: 'Introduce blue backsplash accents', rationale: 'Water strengthens Wood creativity.', priority: 6, element: '🌊' },
        ],
      }
    })

    await generateFengShui({
      derivedSnapshot: snapshot,
      areas: ['entrance', 'bedroom', 'kitchen', 'study'],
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
          { area: 'entrance', heading: 12 },
          { area: 'bedroom', heading: 45 },
          { area: 'kitchen', heading: 182 },
          { area: 'study', heading: 275 },
        ],
        focusAreas: ['career growth', 'restful sleep'],
        challenges: ['clutter'],
        notes: 'Prefers calming scents and minimal noise.',
      },
      llm,
    })

    const prompt = prompts[0]
    expect(prompt).toContain('BaZi snapshot:')
    expect(prompt).toMatch(/Day Master:\s*Jia/)
    expect(prompt).toMatch(/Year Pillar:\s*Jia-Zi/)
    expect(prompt).toMatch(/Dominant elements:\s*wood/i)
    expect(prompt).toMatch(/Lacking elements:\s*metal/i)

    expect(prompt).toContain('Partner DOB: 1992-07-04')
    expect(prompt).not.toMatch(/Alex Chen/)
    expect(prompt).not.toMatch(/gender/i)

    expect(prompt).toContain('Compass rooms (heading° → direction):')
    expect(prompt).toContain('Entrance — 12° → North')
    expect(prompt).toContain('Master Bedroom — 45° → North-East')
    expect(prompt).toContain('Kitchen — 182° → South')
    expect(prompt).toContain('Study — 275° → West')

    expect(prompt).toMatch(/Provide between 6 and 10 total recommendations tailored to these 4 areas/)
    expect(prompt).toMatch(/Each recommendation object must include the keys \["area","action","rationale","element","priority"\]/)
    expect(prompt).toMatch(/The "element" value must be an emoji from \[🔥, 🌊, 🌬️, 🌍, 🪵]/)
    expect(prompt).toMatch(/Explain in the rationale how the action balances or enhances the BaZi profile/)
  })

  it('omits partner details when living solo', async () => {
    const prompts: string[] = []
    const llm = vi.fn(async (prompt: string) => {
      prompts.push(prompt)
      return {
        recos: [
          { area: 'entrance', action: 'Add warm lanterns', rationale: 'Invites Fire to welcome Metal support.', priority: 1, element: '🔥' },
          { area: 'bedroom', action: 'Place a jade plant', rationale: 'Wood nourishes stagnant qi gently.', priority: 2, element: '🪵' },
          { area: 'kitchen', action: 'Keep copper utensils visible', rationale: 'Metal presence tempers Wood excess.', priority: 3, element: '🌬️' },
          { area: 'study', action: 'Diffuse cedar oil', rationale: 'Wood scents sharpen focus.', priority: 4, element: '🪵' },
          { area: 'entrance', action: 'Lay an earth-toned rug', rationale: 'Earth grounds incoming qi.', priority: 5, element: '🌍' },
          { area: 'kitchen', action: 'Introduce blue backsplash accents', rationale: 'Water strengthens Wood creativity.', priority: 6, element: '🌊' },
        ],
      }
    })

    await generateFengShui({
      derivedSnapshot: snapshot,
      areas: ['entrance', 'bedroom', 'kitchen', 'study'],
      inputs: {
        plan: 'free',
        rooms: [
          { area: 'entrance', heading: 12 },
          { area: 'bedroom', heading: 45 },
          { area: 'kitchen', heading: 182 },
          { area: 'study', heading: 275 },
        ],
        focusAreas: ['career growth'],
        challenges: ['clutter'],
        notes: undefined,
      },
      llm,
    })

    const prompt = prompts[0]
    expect(prompt).not.toContain('Partner DOB:')
    expect(prompt).not.toMatch(/partner/i)
  })
})
