import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'teal'

const variants: Record<Variant, string> = {
  primary:
    'bg-yellow text-ink border-2 border-ink/10 shadow-button hover:-translate-y-0.5 hover:shadow-button-hover active:translate-y-0',
  secondary:
    'bg-white text-ink border-2 border-line hover:border-teal-deep hover:text-teal-deep',
  ghost: 'bg-transparent text-ink hover:bg-ink/5',
  teal: 'bg-teal-deep text-white hover:bg-ink',
}

export function buttonClass(variant: Variant = 'primary', className = '') {
  return `inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${className}`
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button className={buttonClass(variant, className)} {...props} />
}
