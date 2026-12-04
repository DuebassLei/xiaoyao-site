import Link from 'next/link'

import type { Resource } from '@/payload-types'
import { mediaUrl, resourceHost } from '@/lib/data'
import { Badge } from '@/components/ui/Badge'

export function ResourceCard({ resource }: { resource: Resource }) {
  const logo = mediaUrl(resource.logo)

  return (
    <Link
      href={`/resources/${resource.slug}`}
      className="group flex items-start gap-4 rounded-2xl border border-line bg-white p-4 transition hover:border-primary-line hover:shadow-card"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary-soft text-base font-black text-primary-ink">
        {logo ? (
          <img src={logo} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          resource.title.slice(0, 1)
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-extrabold">{resource.title}</span>
          {resource.featured && <Badge tone="yellow">推荐</Badge>}
        </span>
        <span className="mt-0.5 block text-xs text-muted">{resourceHost(resource.url)}</span>
        {resource.description && (
          <span className="mt-1.5 line-clamp-2 block text-sm leading-6 text-body">{resource.description}</span>
        )}
      </span>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="mt-1 shrink-0 text-muted transition group-hover:text-primary-ink"
      >
        <path d="M7 17 17 7" />
        <path d="M8 7h9v9" />
      </svg>
    </Link>
  )
}
