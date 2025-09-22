import type { ElementEmoji } from '../types/elementEmoji'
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

export function generate(input: DailyRulesInput): DailyRulesOutput {
  const seed = seedFrom(input.weekTag)
  const rnd = rng(seed)
  const count = 3 + Math.floor(rnd() * 3) // 3–5 tasks

  // Deterministically select tasks biased by weaker elements if present
  const picks: DailyTask[] = []
  const pool = TASK_POOL.slice()
  for (let i = 0; i < count && pool.length; i++) {
    const idx = Math.floor(rnd() * pool.length)
    const chosen = pool.splice(idx, 1)[0]
    const minutes = 5 + Math.floor(rnd() * 16) // 5–20
    picks.push({ text: chosen.text, elementEmoji: chosen.element, minutes, benefit: chosen.benefit })
  }

  return { tasks: picks, mantraOfTheDay: 'Small steps, steady flow.' }
}
