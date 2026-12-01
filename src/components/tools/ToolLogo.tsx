import { mediaUrl } from '@/lib/data'

export function ToolLogo({ name, logo, size = 'md' }: { name: string; logo?: unknown; size?: 'sm' | 'md' | 'lg' }) {
  const url = mediaUrl(logo)
  const sizes = { sm: 'h-9 w-9 text-sm', md: 'h-12 w-12 text-lg', lg: 'h-16 w-16 text-2xl' }
  const pixels = { sm: 36, md: 48, lg: 64 }

  if (url) {
    return (
      <img
        src={url}
        alt={`${name} Logo`}
        width={pixels[size]}
        height={pixels[size]}
        className={`${sizes[size]} shrink-0 rounded-2xl border border-line object-cover`}
        loading="lazy"
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizes[size]} flex shrink-0 items-center justify-center rounded-2xl border border-primary-line bg-primary-soft font-extrabold text-primary-ink`}
    >
      {name.slice(0, 1)}
    </span>
  )
}
