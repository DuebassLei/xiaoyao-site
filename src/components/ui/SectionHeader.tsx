import Link from 'next/link'

export function SectionHeader({
  title,
  subtitle,
  href,
  linkText = '查看全部',
}: {
  title: string
  subtitle?: string
  href?: string
  linkText?: string
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-body">{subtitle}</p>}
      </div>
      {href && (
        <Link href={href} className="shrink-0 text-sm font-semibold text-primary-ink hover:underline">
          {linkText} →
        </Link>
      )}
    </div>
  )
}
