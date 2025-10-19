import { create } from 'zustand'

export type NarrativePoint = {
  title: string
  insight: string
  action: string
}

export type CompatibilityNarrative = {
  synergy: NarrativePoint[]
  conflict: NarrativePoint[]
  provenance?: {
    prompt?: string
    promptHash?: string
    llmVersion?: string
    generatedAt?: number
    cacheStatus?: 'hit' | 'miss' | 'fallback'
  }
}

export type RelationshipNodeInput = {
  id: string
  name: string
  relationType: string
  pairHash: string
  narrative: CompatibilityNarrative
  isSelf?: boolean
}

export type RelationshipGraphNode = RelationshipNodeInput & {
  x: number
  y: number
}

interface GraphState {
  nodes: RelationshipGraphNode[]
  selectedId: string | null
  setNodes: (nodes: RelationshipNodeInput[]) => void
  updatePosition: (id: string, coords: { x?: number | null; y?: number | null }) => void
  selectNode: (id: string) => void
  moveSelection: (delta: number) => void
}

const INITIAL_OFFSET = 180
const NODE_SPACING = 64
export const SELF_NODE_ID = '__relationships__self__'

export const useRelationshipsGraphStore = create<GraphState>((set, get) => ({
  nodes: [],
  selectedId: null,
  setNodes: (incoming) =>
    set((state) => {
      const existing = new Map(state.nodes.map((node) => [node.id, node]))
      let orbitIndex = 0
      const nextNodes: RelationshipGraphNode[] = incoming.map((node) => {
        const prev = existing.get(node.id)
        const isSelf = Boolean(node.isSelf || node.id === SELF_NODE_ID)
        const fallbackX =
          prev?.x ?? (isSelf ? 0 : INITIAL_OFFSET + orbitIndex * NODE_SPACING)
        const fallbackY =
          prev?.y ?? (isSelf ? 0 : INITIAL_OFFSET + orbitIndex * NODE_SPACING)
        if (!isSelf) {
          orbitIndex += 1
        }
        return {
          ...node,
          isSelf,
          x: fallbackX,
          y: fallbackY,
        }
      })

      let selectedId = state.selectedId
      const hasExistingSelection =
        selectedId && nextNodes.some((node) => node.id === selectedId && !node.isSelf)

      if (!hasExistingSelection) {
        const firstConnection = nextNodes.find((node) => !node.isSelf)
        selectedId = firstConnection?.id ?? null
      }

      return { nodes: nextNodes, selectedId }
    }),
  updatePosition: (id, coords) =>
    set((state) => {
      let changed = false
      const nodes = state.nodes.map((node) => {
        if (node.id !== id) return node
        const nextX = typeof coords.x === 'number' ? coords.x : node.x
        const nextY = typeof coords.y === 'number' ? coords.y : node.y
        if (Math.abs(nextX - node.x) < 0.5 && Math.abs(nextY - node.y) < 0.5) {
          return node
        }
        changed = true
        return { ...node, x: nextX, y: nextY }
      })
      if (!changed) return state
      return { nodes }
    }),
  selectNode: (id) =>
    set((state) => {
      const node = state.nodes.find((entry) => entry.id === id)
      if (!node || node.isSelf) return state
      if (state.selectedId === id) return state
      return { selectedId: id }
    }),
  moveSelection: (delta) => {
    const { nodes, selectedId } = get()
    const selectable = nodes.filter((node) => !node.isSelf)
    if (selectable.length === 0) return
    const currentIndex = selectedId ? selectable.findIndex((node) => node.id === selectedId) : -1
    const nextIndex =
      currentIndex >= 0
        ? (currentIndex + delta + selectable.length) % selectable.length
        : delta >= 0
          ? 0
          : selectable.length - 1
    const nextId = selectable[nextIndex]?.id ?? null
    if (!nextId || nextId === selectedId) return
    set({ selectedId: nextId })
  },
}))

export const selectNodes = (state: GraphState) => state.nodes
export const selectSelectedNode = (state: GraphState) => {
  if (!state.selectedId) return null
  const node = state.nodes.find((entry) => entry.id === state.selectedId) ?? null
  return node && !node.isSelf ? node : null
}
