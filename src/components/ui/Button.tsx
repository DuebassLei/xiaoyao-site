import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'teal'

const variants: Record<Variant, string> = {
  primary:
    'bg-primary text-on-primary border-2 border-primary-deep/10 shadow-button hover:-translate-y-0.5 hover:bg-primary-deep hover:shadow-button-hover active:translate-y-0',
  secondary:
    'bg-white text-ink border-2 border-line hover:border-primary hover:text-primary-ink',
  ghost: 'bg-transparent text-body hover:bg-surface-soft',
  teal: 'bg-primary-ink text-on-primary hover:bg-primary-deep',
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
