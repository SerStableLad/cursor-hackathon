import { z } from 'zod'

// Utility: Deep readonly type for derived structs
type Primitive = string | number | boolean | bigint | symbol | null | undefined
export type DeepReadonly<T> = T extends Primitive
  ? T
  : T extends Array<infer U>
    ? ReadonlyArray<DeepReadonly<U>>
    : { readonly [K in keyof T]: DeepReadonly<T[K]> }

export const Element = z.enum(['wood', 'fire', 'earth', 'metal', 'water'])
export const Accuracy = z.enum(['full', 'partial'])

export const Stem = z.enum(['Jia', 'Yi', 'Bing', 'Ding', 'Wu', 'Ji', 'Geng', 'Xin', 'Ren', 'Gui'])
export const Branch = z.enum(['Zi', 'Chou', 'Yin', 'Mao', 'Chen', 'Si', 'Wu', 'Wei', 'Shen', 'You', 'Xu', 'Hai'])

export const Pillar = z
  .object({
    stem: Stem,
    branch: Branch,
    hiddenStems: z.array(Stem).min(0).max(3),
  })
  .strict()

export const NameGrid = z
  .object({
    tiange: z.number().int().min(1),
    dige: z.number().int().min(1),
    renge: z.number().int().min(1),
    waige: z.number().int().min(1),
    zongge: z.number().int().min(1),
    elementFromGrids: z
      .object({
        wood: z.number().int().min(0).max(5),
        fire: z.number().int().min(0).max(5),
        earth: z.number().int().min(0).max(5),
        metal: z.number().int().min(0).max(5),
        water: z.number().int().min(0).max(5),
      })
      .strict(),
    auspicious: z
      .object({
        tiange: z.boolean(),
        dige: z.boolean(),
        renge: z.boolean(),
        waige: z.boolean(),
        zongge: z.boolean(),
      })
      .strict(),
  })
  .strict()

export const DerivedSnapshot = z
  .object({
    pillars: z
      .object({
        year: Pillar,
        month: Pillar,
        day: Pillar,
        hour: Pillar.optional(),
      })
      .strict(),
    dayMaster: Stem,
    elementScores: z
      .object({
        wood: z.number().int().min(0).max(100),
        fire: z.number().int().min(0).max(100),
        earth: z.number().int().min(0).max(100),
        metal: z.number().int().min(0).max(100),
        water: z.number().int().min(0).max(100),
      })
      .strict(),
    imbalanceSummary: z
      .object({
        dominant: z.array(Element).max(2),
        lacking: z.array(Element).max(2),
        comment: z.string().default(''),
      })
      .strict(),
    nameAnalysis: NameGrid,
    accuracy: Accuracy,
  })
  .strict()

export type Element = z.infer<typeof Element>
export type Accuracy = z.infer<typeof Accuracy>
export type Stem = z.infer<typeof Stem>
export type Branch = z.infer<typeof Branch>
export type Pillar = DeepReadonly<z.infer<typeof Pillar>>
export type NameGrid = DeepReadonly<z.infer<typeof NameGrid>>
export type DerivedSnapshot = DeepReadonly<z.infer<typeof DerivedSnapshot>>

export function validateDerivedSnapshot(
  obj: unknown
): { ok: true } | { ok: false; errors: string[] } {
  const res = DerivedSnapshot.safeParse(obj)
  if (res.success) return { ok: true }
  return { ok: false, errors: res.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) }
}
