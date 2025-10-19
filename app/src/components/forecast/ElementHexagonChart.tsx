import { useId, useMemo } from 'react'
import type { Element } from '../../lib/zod-schemas/derived'
import {
  ELEMENTS,
  ELEMENT_DESCRIPTIONS,
  ELEMENT_EMOJI_MAP,
  ELEMENT_LABEL_MAP,
  computeNameBoostedScores,
  normalizeElementScores,
} from './elementBalance'
import type { Scores } from './elementBalance'

type Props = {
  baseScores: Scores
  nameSupport?: Scores
  size?: number
}

function polarToCartesian(center: number, radius: number, angle: number, valueRatio: number) {
  const r = radius * valueRatio
  return {
    x: center + Math.cos(angle) * r,
    y: center + Math.sin(angle) * r,
  }
}

function buildPath(points: Array<{ x: number; y: number }>) {
  return points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${pt.x.toFixed(2)},${pt.y.toFixed(2)}`)
    .join(' ') + ' Z'
}

const AXIS_ANGLES = ELEMENTS.map((_, index) => (Math.PI * 2 * index) / ELEMENTS.length - Math.PI / 2)
const GRID_LEVELS = [0.25, 0.5, 0.75, 1]
const BASE_STROKE = 'var(--chart-element-core-stroke)'
const BASE_FILL = 'var(--chart-element-core-fill)'
const BOOST_STROKE = 'var(--chart-element-boost-stroke)'
const BOOST_GRADIENT_START = 'var(--chart-element-boost-gradient-start)'
const BOOST_GRADIENT_END = 'var(--chart-element-boost-gradient-end)'
const VALUE_TEXT_COLOR = 'var(--chart-element-text-primary)'
const LABEL_TEXT_COLOR = 'var(--chart-element-label)'
const CENTER_DOT_COLOR = 'var(--chart-element-label)'

function buildValuePoints(values: Record<Element, number>, center: number, radius: number) {
  return ELEMENTS.map((el, index) => {
    const ratio = values[el] / 100
    return polarToCartesian(center, radius, AXIS_ANGLES[index], ratio)
  })
}

export default function ElementHexagonChart({ baseScores, nameSupport, size = 260 }: Props) {
  const padding = 32
  const inner = size
  const total = inner + padding * 2
  const center = padding + inner / 2
  const radius = inner / 2 - 18
  const gradientSeed = useId()
  const boostGradientId = `hexagon-name-boost-${gradientSeed}`

  const baseValues = useMemo(() => normalizeElementScores(baseScores), [baseScores])
  const boostedValues = useMemo(
    () => computeNameBoostedScores(baseScores, nameSupport),
    [baseScores, nameSupport],
  )

  const basePolygon = useMemo(() => {
    const points = buildValuePoints(baseValues, center, radius)
    return { points, path: buildPath(points) }
  }, [baseValues, center, radius])

  const boostedPolygon = useMemo(() => {
    const points = buildValuePoints(boostedValues, center, radius)
    return { points, path: buildPath(points) }
  }, [boostedValues, center, radius])

  const gridPolygons = useMemo(
    () =>
      GRID_LEVELS.map((ratio) => {
        const points = AXIS_ANGLES.map((angle) => polarToCartesian(center, radius, angle, ratio))
        return { ratio, path: buildPath(points) }
      }),
    [center, radius],
  )

  return (
    <div className="hexagon-chart-shell flex w-full flex-col items-center gap-5">
      <svg
        className="hexagon-chart-canvas aspect-square"
        viewBox={`0 0 ${total} ${total}`}
        role="img"
        aria-label="Wu Xing element balance chart"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id={boostGradientId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={BOOST_GRADIENT_START} stopOpacity={0.7} />
            <stop offset="100%" stopColor={BOOST_GRADIENT_END} stopOpacity={0.45} />
          </linearGradient>
        </defs>
        <g>
          {gridPolygons.map(({ ratio, path }) => (
            <path
              key={`grid-${ratio}`}
              d={path}
              fill="none"
              stroke="#d8dfe6"
              strokeWidth={0.8}
              opacity={ratio === 1 ? 1 : 0.6}
            />
          ))}

          {ELEMENTS.map((el, index) => {
            const angle = AXIS_ANGLES[index]
            const outer = polarToCartesian(center, radius, angle, 1)
            return (
              <line
                key={`axis-${el}`}
                x1={center}
                y1={center}
                x2={outer.x}
                y2={outer.y}
                stroke="#c3ccd6"
                strokeWidth={0.8}
              />
            )
          })}

          <path d={basePolygon.path} fill={BASE_FILL} stroke={BASE_STROKE} strokeWidth={2} />

          <path d={boostedPolygon.path} fill={`url(#${boostGradientId})`} stroke={BOOST_STROKE} strokeWidth={2} />

          {basePolygon.points.map((pt, idx) => (
            <circle key={`base-${idx}`} cx={pt.x} cy={pt.y} r={3.5} fill={BASE_STROKE} stroke="white" strokeWidth={1} />
          ))}

          {boostedPolygon.points.map((pt, idx) => (
            <circle key={`boost-${idx}`} cx={pt.x} cy={pt.y} r={3.5} fill={BOOST_STROKE} stroke="white" strokeWidth={1} />
          ))}

          {ELEMENTS.map((el, index) => {
            const angle = AXIS_ANGLES[index]
            const baseVal = baseValues[el]
            const boostedVal = boostedValues[el]
            const ratio = Math.max(baseVal, boostedVal) / 100
            const textRatio = Math.min(1.2, Math.max(0.2, ratio + 0.12))
            const pos = polarToCartesian(center, radius, angle, textRatio)
            return (
              <text
                key={`val-${el}`}
                x={pos.x}
                y={pos.y}
                textAnchor={Math.cos(angle) > 0.3 ? 'start' : Math.cos(angle) < -0.3 ? 'end' : 'middle'}
                dominantBaseline={Math.sin(angle) > 0.35 ? 'hanging' : Math.sin(angle) < -0.35 ? 'alphabetic' : 'middle'}
                className="text-xs font-mono"
                fill={VALUE_TEXT_COLOR}
              >
                {`${Math.round(baseVal)}→${Math.round(boostedVal)}`}
              </text>
            )
          })}

          {ELEMENTS.map((el, index) => {
            const angle = AXIS_ANGLES[index]
            const labelPoint = polarToCartesian(center, radius + 14, angle, 1)
            return (
              <text
                key={`label-${el}`}
                x={labelPoint.x}
                y={labelPoint.y}
                textAnchor={Math.cos(angle) > 0.3 ? 'start' : Math.cos(angle) < -0.3 ? 'end' : 'middle'}
                dominantBaseline={Math.sin(angle) > 0.35 ? 'hanging' : Math.sin(angle) < -0.35 ? 'alphabetic' : 'middle'}
                className="text-xs"
                fill={LABEL_TEXT_COLOR}
              >
                {ELEMENT_EMOJI_MAP[el]} {ELEMENT_LABEL_MAP[el]}
              </text>
            )
          })}

          <circle cx={center} cy={center} r={2} fill={CENTER_DOT_COLOR} />
        </g>
      </svg>
      <div className="help-sage w-full text-xs">
        <div className="hexagon-chart-key mx-auto grid w-[60%] grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3">
            <span className="hexagon-chart-chip hexagon-chart-chip-core" aria-hidden="true" />
            <span>Core element score</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hexagon-chart-chip hexagon-chart-chip-boost" aria-hidden="true" />
            <span>With name support</span>
          </div>
        </div>
        <div className="mt-4 grid w-full grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {ELEMENTS.map((el) => {
            return (
              <div key={`legend-${el}`} className="hexagon-chart-legend-card flex flex-col gap-1 rounded-sm p-3">
                <div className="hexagon-chart-legend-title flex items-center justify-between text-sm">
                  <span>
                    {ELEMENT_EMOJI_MAP[el]} {ELEMENT_LABEL_MAP[el]}
                  </span>
                </div>
                <p className="hexagon-chart-legend-body leading-snug">{ELEMENT_DESCRIPTIONS[el]}</p>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
