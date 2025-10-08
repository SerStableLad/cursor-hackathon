import type { ReactElement } from 'react'
import MetadataChip from './MetadataChip'

export type Story = () => ReactElement

export const Priority: Story = () => (
  <MetadataChip label="Priority" value="1" />
)

export const ElementFire: Story = () => (
  <MetadataChip label="Element" value="Fire" icon="🔥" />
)

export const AccentShared: Story = () => (
  <MetadataChip label="Shared focus" tone="accent" />
)
