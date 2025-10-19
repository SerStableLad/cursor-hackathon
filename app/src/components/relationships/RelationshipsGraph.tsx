import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { forceSimulation, forceManyBody, forceCenter, forceCollide, forceLink } from 'd3-force'
import { cx } from '@/lib/cx'
import {
  useRelationshipsGraphStore,
  selectNodes,
  selectSelectedNode,
} from '@/stores/relationshipsGraph'

const DEFAULT_WIDTH = 960
const DEFAULT_HEIGHT = 640

export function RelationshipsGraph() {
  const nodes = useRelationshipsGraphStore(selectNodes)
  const selectedNode = useRelationshipsGraphStore(selectSelectedNode)
  const selectNode = useRelationshipsGraphStore((state) => state.selectNode)
  const moveSelection = useRelationshipsGraphStore((state) => state.moveSelection)
  const updatePosition = useRelationshipsGraphStore((state) => state.updatePosition)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const nodeRefs = useRef(new Map<string, HTMLButtonElement>())
  const [dimensions, setDimensions] = useState({ width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT })

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const width = container.clientWidth || DEFAULT_WIDTH
    const height = container.clientHeight || DEFAULT_HEIGHT
    setDimensions({ width, height })
  }, [])

  const nodeKey = useMemo(() => nodes.map((node) => node.id).join('|'), [nodes])

  useEffect(() => {
    if (!nodes.length) return

    const simulationNodes = nodes.map((node) => {
      const copy: any = { ...node }
      if (node.isSelf) {
        copy.fx = dimensions.width / 2
        copy.fy = dimensions.height / 2
      }
      return copy
    })

    const centerNode = nodes.find((node) => node.isSelf)
    const links = centerNode
      ? nodes
          .filter((node) => !node.isSelf)
          .map((target) => ({ source: centerNode.id, target: target.id }))
      : []

    const simulation = forceSimulation(simulationNodes)
      .force('charge', forceManyBody().strength(-220))
      .force('center', forceCenter(dimensions.width / 2, dimensions.height / 2))
      .force('collide', forceCollide().radius(90).strength(0.9))

    if (typeof (simulation as any).nodes === 'function') {
      ;(simulation as any).nodes(simulationNodes)
    }

    if (links.length) {
      simulation.force(
        'link',
        forceLink(links)
          .id((node: any) => node.id)
          .distance(220)
          .strength(0.2),
      )
    }

    simulation.alpha(0.9).restart()

    simulation.on('tick', () => {
      for (const node of simulationNodes) {
        if (typeof node.x === 'number' && typeof node.y === 'number') {
          updatePosition(node.id, { x: node.x, y: node.y })
        }
      }
    })

    return () => {
      simulation.stop()
    }
  }, [nodeKey, dimensions.width, dimensions.height, updatePosition])

  useEffect(() => {
    if (!selectedNode) return
    const element = nodeRefs.current.get(selectedNode.id)
    if (element && element !== document.activeElement) {
      element.focus({ preventScroll: true })
    }
  }, [selectedNode?.id])

  const handleNodeRef = (id: string, element: HTMLButtonElement | null) => {
    if (!element) {
      nodeRefs.current.delete(id)
    } else {
      nodeRefs.current.set(id, element)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      moveSelection(1)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      moveSelection(-1)
    }
  }

  return (
    <div ref={containerRef} className="relationship-graph-surface">
      <div className="absolute inset-0">
        {nodes.map((node) => {
          const isSelected = selectedNode?.id === node.id
          const x = Math.round(node.x ?? dimensions.width / 2)
          const y = Math.round(node.y ?? dimensions.height / 2)
          const transform = `translate(${x}px, ${y}px)`
          const relationLabel = formatRelation(node.relationType)
          const isSelf = Boolean(node.isSelf)
          return (
            <button
              key={node.id}
              ref={(element) => handleNodeRef(node.id, element)}
              type="button"
              data-testid="relationship-node"
              data-self={isSelf ? 'true' : undefined}
              className={cx('relationship-node focus-sage-ring', {
                'relationship-node--selected': isSelected,
                'relationship-node--self': isSelf,
              })}
              onClick={() => {
                if (!isSelf) selectNode(node.id)
              }}
              onFocus={() => {
                if (!isSelf) selectNode(node.id)
              }}
              onKeyDown={handleKeyDown}
              aria-pressed={isSelf ? undefined : isSelected}
              tabIndex={isSelf ? -1 : isSelected ? 0 : -1}
              disabled={isSelf}
              style={{ transform }}
            >
              <span className="relationship-node__tag">{relationLabel}</span>
              <span className="relationship-node__name">{node.name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function formatRelation(type: string): string {
  return type.replace(/[_-]+/g, ' ').toUpperCase()
}

export default RelationshipsGraph
