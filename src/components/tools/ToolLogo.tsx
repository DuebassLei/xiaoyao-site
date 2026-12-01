import { mediaUrl } from '@/lib/data'

export function ToolLogo({ name, logo, size = 'md' }: { name: string; logo?: unknown; size?: 'sm' | 'md' | 'lg' }) {
  const url = mediaUrl(logo)
  const sizes = { sm: 'h-9 w-9 text-sm', md: 'h-12 w-12 text-lg', lg: 'h-16 w-16 text-2xl' }
  const gradients = [
    'from-teal-soft to-teal',
    'from-yellow to-yellow-deep',
    'from-cream-deep to-yellow',
    'from-teal to-teal-deep',
  ]
  const gradient = gradients[name.length % gradients.length]

  if (url) {
    return <img src={url} alt={`${name} Logo`} className={`${sizes[size]} shrink-0 rounded-2xl border border-line object-cover`} loading="lazy" />
  }

  return (
    <span className={`${sizes[size]} flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} font-extrabold text-ink`}>
      {name.slice(0, 1)}
    </span>
  )
}
