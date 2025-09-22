export const BRANCHES = ['Zi','Chou','Yin','Mao','Chen','Si','Wu','Wei','Shen','You','Xu','Hai'] as const
export type Branch = typeof BRANCHES[number]

export const BRANCH_TO_ELEMENT: Record<Branch, 'wood' | 'fire' | 'earth' | 'metal' | 'water'> = {
  Zi: 'water',
  Chou: 'earth',
  Yin: 'wood',
  Mao: 'wood',
  Chen: 'earth',
  Si: 'fire',
  Wu: 'fire',
  Wei: 'earth',
  Shen: 'metal',
  You: 'metal',
  Xu: 'earth',
  Hai: 'water',
}

