import type { ForecastCategory, ForecastInsights as ForecastInsightsType } from '../zod-schemas/forecast'
import type { ElementEmoji } from '../types/elementEmoji'
import type { LifeArea } from '../lifeAreas'
import { lifeAreaEmoji, lifeAreaLabel } from '../lifeAreas'
import type { DailyRulesInput, DailyRulesOutput, DailyTask } from '../types/daily'

function seedFrom(tag: string): number {
  let h = 0
  for (let i = 0; i < tag.length; i++) h = (h * 31 + tag.charCodeAt(i)) | 0
  return (h >>> 0) || 1
}

function rng(seed: number) {
  let s = seed
  return () => {
    // xorshift32
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 0xffffffff
  }
}

const TASK_POOL: Array<{ text: string; element: ElementEmoji; benefit: string }> = [
  {
    text: '10 slow breaths by window',
    element: '🌬️',
    benefit: 'Balances Air | Mental focus - Slow breathing steadies your nervous system so your mind resets before deep work.',
  },
  {
    text: 'Light stretch and sun',
    element: '🔥',
    benefit: 'Balances Fire | Vitality - Gentle movement and sunlight warm tight muscles so you feel awake and motivated.',
  },
  {
    text: 'Tidy one surface',
    element: '🌍',
    benefit: 'Balances Earth | Environment - Clearing one surface reduces visual noise so your space feels grounded and calm.',
  },
  {
    text: 'Wipe screen and keyboard',
    element: '🌬️',
    benefit: 'Balances Air | Workflow - Refreshing the tools you touch signals a crisp reset and keeps focus on what matters.',
  },
  {
    text: 'Sip warm water',
    element: '🌊',
    benefit: 'Balances Water | Wellbeing - Warm hydration soothes digestion so energy and emotions stay steady.',
  },
  {
    text: 'Water a plant',
    element: '🪵',
    benefit: 'Balances Wood | Growth - Caring for a plant offers a mindful pause that nurtures optimism and connection to your space.',
  },
  {
    text: 'Budget 10 minutes',
    element: '🌍',
    benefit: 'Balances Earth | Security - A quick money check-in reinforces stability before small issues become stress.',
  },
  {
    text: 'Inbox zero for 15 emails',
    element: '🌬️',
    benefit: 'Balances Air | Communication - Clearing a handful of emails closes open loops so attention stops fragmenting.',
  },
  {
    text: 'Journal three lines',
    element: '🪵',
    benefit: 'Balances Wood | Inner growth - Three quick lines capture insights and feelings so growth stays consistent without pressure.',
  },
  {
    text: 'Walk 10 minutes',
    element: '🔥',
    benefit: 'Balances Fire | Momentum - A brisk walk boosts circulation so confidence and creativity rise for the rest of the day.',
  },
]

function buildTasksFromInsights(insights?: ForecastInsightsType): DailyTask[] {
  if (!insights) return []
  const tasks: DailyTask[] = []
  for (const cat of insights.categories) {
    const primary = cat.dos?.[0] ?? cat.opportunities?.[0]
    if (!primary) continue
    const text = primary.trim().replace(/[.。]+$/, '')
    const benefitSource = cat.opportunities?.find((entry) => entry !== primary) ?? cat.opportunities?.[0] ?? cat.summary
    const area = cat.category as LifeArea
    const label = lifeAreaLabel(area)
    const benefit = `${label} focus — ${benefitSource}`
    tasks.push({
      text,
      elementEmoji: lifeAreaEmoji(area),
      minutes: 15,
      benefit,
    })
  }
  return tasks.slice(0, 5)
}

const BITE_PRESETS = {
  health: {
    element: '🌊' as ElementEmoji,
    text: 'Set a 12-minute timer for gentle breathwork and shoulder rolls, finishing with a warm glass of water.',
    effect: 'This nourishes Water energy so your body and mind stay supple.',
  },
  wealth: {
    element: '🌍' as ElementEmoji,
    text: 'Spend 10 minutes reconciling today’s spending and move a small amount into a savings bucket.',
    effect: 'This anchors Earth energy, reinforcing long-term stability.',
  },
  career: {
    element: '🔥' as ElementEmoji,
    text: 'Block 12 minutes to rehearse a concise status update aloud, then polish and schedule it.',
    effect: 'This tends Fire energy so your visibility stays confident and clear.',
  },
  relationships: {
    element: '🪵' as ElementEmoji,
    text: 'Craft a thoughtful voice note or message and send it to someone you want to reconnect with.',
    effect: 'This feeds Wood energy, helping your connections grow with warmth.',
  },
  personalGrowth: {
    element: '🌬️' as ElementEmoji,
    text: 'Journal three lines on what felt most aligned today, then read them aloud once.',
    effect: 'This clears Air energy so your insight stays crisp and grounded.',
  },
} satisfies Record<ForecastCategory, { element: ElementEmoji; text: string; effect: string }>

function buildBiteTask(bite: { label: string; statement: string }, index: number, rnd: () => number): DailyTask {
  const normalized = bite.label.trim().toLowerCase()
  const key = ((): keyof typeof BITE_PRESETS | null => {
    if (normalized === 'health') return 'health'
    if (normalized === 'wealth') return 'wealth'
    if (normalized === 'career') return 'career'
    if (normalized === 'relationships') return 'relationships'
    if (normalized === 'personal growth' || normalized === 'personal_growth' || normalized === 'personalgrowth') return 'personalGrowth'
    return null
  })()

  const preset = key ? BITE_PRESETS[key] : {
    element: (['🔥', '🌊', '🌬️', '🌍', '🪵'] as ElementEmoji[])[index % 5],
    text: `Spend 12 intentional minutes advancing something important to your ${bite.label.toLowerCase()} focus.`,
    effect: 'This keeps your elemental flow responsive and balanced.',
  }

  const minutes = 10 + Math.floor(rnd() * 6) // 10–15 minutes
  const statement = bite.statement.trim()
  const effectSuffix = statement.length > 0 ? ` ${statement}` : ''
  const benefit = `${preset.effect}${effectSuffix}`.trim()

  return {
    text: preset.text,
    elementEmoji: preset.element,
    minutes,
    benefit: benefit.length > 260 ? `${benefit.slice(0, 257)}…` : benefit,
  }
}

export function generate(input: DailyRulesInput): DailyRulesOutput {
  const seed = seedFrom(input.weekTag)
  const rnd = rng(seed)
  const insightTasks = buildTasksFromInsights(input.dailyInsights)
  const biteTasks: DailyTask[] = Array.isArray(input.dailyBites)
    ? input.dailyBites.slice(0, 3).map((bite, index) => buildBiteTask(bite, index, rnd))
    : []
  const combinedSeeded = [...biteTasks, ...insightTasks]
  const baseCount = 3 + Math.floor(rnd() * 3) // 3–5 tasks
  const target = Math.min(5, Math.max(baseCount, combinedSeeded.length))

  // Deterministically select tasks biased by weaker elements if present
  const picks: DailyTask[] = combinedSeeded.slice(0, target)
  const pool = TASK_POOL.slice()
  for (let i = picks.length; i < target && pool.length; i++) {
    const idx = Math.floor(rnd() * pool.length)
    const chosen = pool.splice(idx, 1)[0]
    const minutes = 5 + Math.floor(rnd() * 16) // 5–20
    picks.push({ text: chosen.text, elementEmoji: chosen.element, minutes, benefit: chosen.benefit })
  }

  return { tasks: picks, mantraOfTheDay: 'Small steps, steady flow.' }
}
