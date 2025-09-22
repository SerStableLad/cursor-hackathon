import { z } from 'zod'

export const OverviewCategory = z.enum([
  'health',
  'wealth',
  'career',
  'relationships',
  'personalGrowth',
])

export const OverviewCard = z
  .object({
    category: OverviewCategory,
    headline: z.string().min(1).max(120),
    insight: z.string().min(1).max(600),
  })
  .strict()

export const OverviewInsights = z
  .object({
    summary: z.string().min(1).max(800),
    cards: z
      .array(OverviewCard)
      .length(5)
      .superRefine((arr, ctx) => {
        const seen = new Set<string>()
        for (const item of arr) {
          if (seen.has(item.category)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `duplicate category: ${item.category}`,
              path: ['cards'],
            })
            break
          }
          seen.add(item.category)
        }
      }),
  })
  .strict()

export type OverviewInsights = z.infer<typeof OverviewInsights>
export type OverviewCard = z.infer<typeof OverviewCard>
export type OverviewCategory = z.infer<typeof OverviewCategory>

export function validateOverviewInsights(
  obj: unknown
): { ok: true } | { ok: false; errors: string[] } {
  const res = OverviewInsights.safeParse(obj)
  if (res.success) return { ok: true }
  return {
    ok: false,
    errors: res.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`),
  }
}

