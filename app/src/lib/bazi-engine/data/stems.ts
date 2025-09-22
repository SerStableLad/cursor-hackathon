export const STEMS = ['Jia','Yi','Bing','Ding','Wu','Ji','Geng','Xin','Ren','Gui'] as const
export type Stem = typeof STEMS[number]

export const STEM_TO_ELEMENT: Record<Stem, 'wood' | 'fire' | 'earth' | 'metal' | 'water'> = {
  Jia: 'wood',
  Yi: 'wood',
  Bing: 'fire',
  Ding: 'fire',
  Wu: 'earth',
  Ji: 'earth',
  Geng: 'metal',
  Xin: 'metal',
  Ren: 'water',
  Gui: 'water',
}

