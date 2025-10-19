import { z } from 'zod'

export const ZiWeiSource = z.enum(['ziwei', 'bazi', 'combined'])

export const ZiWeiSourceBadge = z.object({
  label: z.string().min(1),
  source: ZiWeiSource,
})

export const ZiWeiTimelineEntry = z.object({
  weekOf: z.string().min(1),
  theme: z.string().min(1),
  focus: z.string().min(1),
  action: z.string().min(1),
  sourceAttribution: z.array(ZiWeiSourceBadge).default([{ label: 'Zi Wei timing', source: 'ziwei' }]),
})

export const ZiWeiPillarSummary = z.object({
  name: z.string().min(1),
  element: z.string().min(1),
  outlook: z.string().min(1),
})

export const ZiWeiPalaceHighlight = z.object({
  palace: z.string().min(1),
  highlight: z.string().min(1),
  recommendation: z.string().min(1),
})

export const ZiWeiProvenance = z
  .object({
    promptHash: z.string().min(1).optional(),
    llmVersion: z.string().min(1).optional(),
    generatedAt: z.number().optional(),
  })
  .partial()
  .default({})

export const ZiWeiSnapshotSchema = z.object({
  accuracy: z.enum(['full', 'partial']).default('partial'),
  pillars: z.array(ZiWeiPillarSummary).min(1),
  keyPalaces: z.array(ZiWeiPalaceHighlight).min(1),
  weeklyTimeline: z.array(ZiWeiTimelineEntry).min(1),
  provenance: ZiWeiProvenance,
})

export type ZiWeiSnapshot = z.infer<typeof ZiWeiSnapshotSchema>
export type ZiWeiTimelineEntryData = z.infer<typeof ZiWeiTimelineEntry>
export type ZiWeiSourceBadgeData = z.infer<typeof ZiWeiSourceBadge>
