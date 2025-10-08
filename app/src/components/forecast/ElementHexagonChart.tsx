import type { Element } from '../../lib/zod-schemas/derived'
import {
  ELEMENTS,
  ELEMENT_DESCRIPTIONS,
  ELEMENT_EMOJI_MAP,
  ELEMENT_LABEL_MAP,
  NAME_GRID_BOOST_SCALE,
  clampScore,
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

const BASE_STROKE = '#2f4b96'
const BASE_FILL = 'rgba(47, 75, 150, 0.28)'
const BOOST_STROKE = '#c25a19'

export default function ElementHexagonChart({ baseScores, nameSupport, size = 260 }: Props) {
  const padding = 32
  const inner = size
  const total = inner + padding * 2
  const center = padding + inner / 2
  const radius = inner / 2 - 18
  const axisCount = ELEMENTS.length

  const baseValues: Record<Element, number> = {
    wood: 0,
    fire: 0,
    earth: 0,
    metal: 0,
    water: 0,
  }
  const boostedValues: Record<Element, number> = { ...baseValues }

  const basePoints = ELEMENTS.map((el, index) => {
    const angle = (Math.PI * 2 * index) / axisCount - Math.PI / 2
    const value = clampScore(baseScores[el] ?? 0)
    baseValues[el] = value
    return polarToCartesian(center, radius, angle, value / 100)
  })

  const boostedPoints = ELEMENTS.map((el, index) => {
    const angle = (Math.PI * 2 * index) / axisCount - Math.PI / 2
    const base = clampScore(baseScores[el] ?? 0)
    const support = clampScore((nameSupport?.[el] ?? 0) * (NAME_GRID_BOOST_SCALE / 5), 0, NAME_GRID_BOOST_SCALE)
    const enhanced = clampScore(base + support)
    boostedValues[el] = enhanced
    return polarToCartesian(center, radius, angle, enhanced / 100)
  })

  const gridLevels = [0.25, 0.5, 0.75, 1]

  const gradientPreview = 'linear-gradient(135deg, #f6a266 0%, #e77727 100%)'

  return (
    <div className="flex flex-col items-center gap-5 w-full" style={{ width: '100%' }}>
      <svg
        className="aspect-square"
        viewBox={`0 0 ${total} ${total}`}
        role="img"
        aria-label="Wu Xing element balance chart"
        preserveAspectRatio="xMidYMid meet"
        style={{ overflow: 'visible', width: '70%', maxWidth: '100%' }}
      >
        <defs>
          <linearGradient id="name-boost" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f6a266" stopOpacity={0.7} />
            <stop offset="100%" stopColor="#e77727" stopOpacity={0.45} />
          </linearGradient>
        </defs>
        <g>
          {gridLevels.map((ratio, idx) => {
            const pts = ELEMENTS.map((el, index) => {
              const angle = (Math.PI * 2 * index) / axisCount - Math.PI / 2
              return polarToCartesian(center, radius, angle, ratio)
            })
            return (
              <path
                key={`grid-${idx}`}
                d={buildPath(pts)}
                fill="none"
                stroke="#d8dfe6"
                strokeWidth={0.8}
                opacity={ratio === 1 ? 1 : 0.6}
              />
            )
          })}

          {ELEMENTS.map((el, index) => {
            const angle = (Math.PI * 2 * index) / axisCount - Math.PI / 2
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

          <path d={buildPath(basePoints)} fill={BASE_FILL} stroke={BASE_STROKE} strokeWidth={2} />

          <path d={buildPath(boostedPoints)} fill="url(#name-boost)" stroke={BOOST_STROKE} strokeWidth={2} />

          {basePoints.map((pt, idx) => (
            <circle key={`base-${idx}`} cx={pt.x} cy={pt.y} r={3.5} fill={BASE_STROKE} stroke="white" strokeWidth={1} />
          ))}

          {boostedPoints.map((pt, idx) => (
            <circle key={`boost-${idx}`} cx={pt.x} cy={pt.y} r={3.5} fill={BOOST_STROKE} stroke="white" strokeWidth={1} />
          ))}

          {ELEMENTS.map((el, index) => {
            const angle = (Math.PI * 2 * index) / axisCount - Math.PI / 2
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
                fill="#2c3e67"
              >
                {`${Math.round(baseVal)}→${Math.round(boostedVal)}`}
              </text>
            )
          })}

          {ELEMENTS.map((el, index) => {
            const angle = (Math.PI * 2 * index) / axisCount - Math.PI / 2
            const labelPoint = polarToCartesian(center, radius + 14, angle, 1)
            return (
              <text
                key={`label-${el}`}
                x={labelPoint.x}
                y={labelPoint.y}
                textAnchor={Math.cos(angle) > 0.3 ? 'start' : Math.cos(angle) < -0.3 ? 'end' : 'middle'}
                dominantBaseline={Math.sin(angle) > 0.35 ? 'hanging' : Math.sin(angle) < -0.35 ? 'alphabetic' : 'middle'}
                className="text-xs"
                fill="#42546b"
              >
                {ELEMENT_EMOJI_MAP[el]} {ELEMENT_LABEL_MAP[el]}
              </text>
            )
          })}

          <circle cx={center} cy={center} r={2} fill="#42546b" />
        </g>
      </svg>
      <div className="w-full help-sage text-xs">
        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 mx-auto"
          style={{ width: '50%', minWidth: '240px' }}
        >
          <div className="flex items-center gap-3">
            <span
              className="inline-block h-2 w-8 rounded-sm"
              style={{ background: BASE_STROKE, opacity: 0.85 }}
              aria-hidden="true"
            />
            <span>Core element score</span>
          </div>
          <div className="flex items-center gap-3">
            <span
              className="inline-block h-2 w-8 rounded-sm"
              style={{ background: gradientPreview }}
              aria-hidden="true"
            />
            <span>With name support</span>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 w-full">
          {ELEMENTS.map((el) => {
            const baseVal = Math.round(baseValues[el])
            const boostedVal = Math.round(boostedValues[el])
            const delta = boostedVal - baseVal
            return (
              <div
                key={`legend-${el}`}
                className="flex flex-col gap-1 rounded-sm p-3"
                style={{
                  border: 'var(--sage-border-default)',
                  background: 'color-mix(in oklch, var(--sage-card-background) 90%, white)',
                }}
              >
                <div className="flex items-center justify-between text-sm" style={{ color: 'var(--sage-color-inkBlack)' }}>
                  <span className="flex items-center gap-1">
                    {ELEMENT_EMOJI_MAP[el]} {ELEMENT_LABEL_MAP[el]}
                  </span>
                </div>
                <p className="leading-snug" style={{ color: 'var(--sage-color-stoneGray)' }}>
                  {ELEMENT_DESCRIPTIONS[el]}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
