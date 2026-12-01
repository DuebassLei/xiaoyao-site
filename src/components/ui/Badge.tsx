import type { ReactNode } from 'react'

export function Badge({
  children,
  tone = 'cream',
}: {
  children: ReactNode
  tone?: 'cream' | 'teal' | 'yellow' | 'white' | 'outline'
}) {
  const tones = {
    cream: 'bg-cream-deep text-ink',
    teal: 'bg-teal-soft text-teal-deep',
    yellow: 'bg-yellow text-ink',
    white: 'bg-white/95 text-ink shadow-sm',
    outline: 'border border-line text-muted',
  }
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  )
}
