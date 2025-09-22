import { z } from 'zod'

// Fixed categories per PRD §6 and §9
export const ForecastCategory = z.enum([
  'health',
  'wealth',
  'career',
  'relationships',
  'personalGrowth',
])

export const CategoryInsight = z
  .object({
    category: ForecastCategory,
    summary: z.string().min(1).max(400),
    opportunities: z.array(z.string().min(1).max(200)).min(1).max(5),
    risks: z.array(z.string().min(1).max(200)).min(0).max(5),
    dos: z.array(z.string().min(1).max(160)).min(1).max(5),
    donts: z.array(z.string().min(1).max(160)).min(0).max(5),
    events: z
      .array(
        z
          .object({
            event: z.string().min(1).max(160),
            chance: z.number().int().min(0).max(100), // 0-100%
          })
          .strict(),
      )
      .min(0)
      .max(6)
      .optional()
      .default([]),
  })
  .strict()

export const ForecastInsights = z
  .object({
    categories: z
      .array(CategoryInsight)
      .length(5)
      .superRefine((arr, ctx) => {
        const seen = new Set<string>()
        for (const item of arr) {
          if (seen.has(item.category)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `duplicate category: ${item.category}`,
              path: ['categories'],
            })
            break
          }
          seen.add(item.category)
        }
      }),
  })
  .strict()

export type ForecastCategory = z.infer<typeof ForecastCategory>
export type CategoryInsight = z.infer<typeof CategoryInsight>
export type ForecastInsights = z.infer<typeof ForecastInsights>
export type EventLikelihood = CategoryInsight['events'][number]

export function validateForecastInsights(
  obj: unknown
): { ok: true } | { ok: false; errors: string[] } {
  const res = ForecastInsights.safeParse(obj)
  if (res.success) return { ok: true }
  return {
    ok: false,
    errors: res.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`),
  }
}
