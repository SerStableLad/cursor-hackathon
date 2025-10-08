import type { ReactNode } from 'react'

type Tone = 'neutral' | 'accent'

type MetadataChipProps = {
  label: string
  value?: string
  icon?: ReactNode
  tone?: Tone
  testId?: string
  ariaLabel?: string
}

const TONE_CLASSNAME: Record<Tone, string> = {
  neutral: 'border-slate-300 bg-white/80 text-slate-600',
  accent: 'border-transparent bg-slate-900/90 text-white',
}

export default function MetadataChip({
  label,
  value,
  icon,
  tone = 'neutral',
  testId,
  ariaLabel,
}: MetadataChipProps) {
  const text = value ? `${label} ${value}` : label

  return (
    <span
      data-testid={testId}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] leading-tight tracking-wide ${TONE_CLASSNAME[tone]}`}
      aria-label={ariaLabel ?? text}
    >
      {icon ? (
        <span aria-hidden className="text-base leading-none">
          {icon}
        </span>
      ) : null}
      <span className="uppercase">
        {label}
        {value ? (
          <span className="ml-1 inline-block normal-case font-medium tracking-normal">
            {` ${value}`}
          </span>
        ) : null}
      </span>
    </span>
  )
}
