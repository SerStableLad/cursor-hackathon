import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'

import * as MetadataChipStories from '../components/fengshui/MetadataChip.stories'

describe('MetadataChip stories', () => {
  const renderStory = (story: () => ReactElement) => {
    const { container } = render(story())
    return container.firstChild
  }

  it('matches snapshot for the priority chip story', () => {
    const view = renderStory(MetadataChipStories.Priority)
    expect(view).toMatchInlineSnapshot(`
      <span
        aria-label="Priority 1"
        class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] leading-tight tracking-wide border-slate-300 bg-white/80 text-slate-600"
      >
        <span
          class="uppercase"
        >
          Priority
          <span
            class="ml-1 inline-block normal-case font-medium tracking-normal"
          >
             1
          </span>
        </span>
      </span>
    `)
  })

  it('matches snapshot for the element chip story', () => {
    const view = renderStory(MetadataChipStories.ElementFire)
    expect(view).toMatchInlineSnapshot(`
      <span
        aria-label="Element Fire"
        class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] leading-tight tracking-wide border-slate-300 bg-white/80 text-slate-600"
      >
        <span
          aria-hidden="true"
          class="text-base leading-none"
        >
          🔥
        </span>
        <span
          class="uppercase"
        >
          Element
          <span
            class="ml-1 inline-block normal-case font-medium tracking-normal"
          >
             Fire
          </span>
        </span>
      </span>
    `)
  })
})
