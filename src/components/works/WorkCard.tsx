import Link from 'next/link'

import type { Work } from '@/payload-types'
import { Badge } from '../ui/Badge'

export function workCoverUrl(work: Work, size: 'card' | 'thumbnail' = 'card'): string | null {
  const media = work.cover && typeof work.cover === 'object' ? work.cover : null
  if (!media) return null
  return media.sizes?.[size]?.url || media.url || null
}

export function workKindLabel(kind?: Work['kind']): string {
  switch (kind) {
    case 'miniprogram':
      return '微信小程序'
    case 'open-source':
      return '开源项目'
    case 'design':
      return '视觉设计'
    case 'other':
      return '其他作品'
    default:
      return '网站 / 网页应用'
  }
}

export function WorkCover({ work, className = '' }: { work: Work; className?: string }) {
  const cover = workCoverUrl(work)
  const media = work.cover && typeof work.cover === 'object' ? work.cover : null

  if (cover) {
    return (
      <img
        src={cover}
        alt={media?.alt || `${work.name} 预览图`}
        width={1200}
        height={800}
        loading="lazy"
        className={`h-full w-full object-cover transition duration-500 group-hover:scale-[1.03] ${className}`}
      />
    )
  }

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#eff6ff_0%,#dbeafe_60%,#f8fafc_100%)] dark:bg-[linear-gradient(135deg,#16233f_0%,#1c2d52_60%,#131c2e_100%)]">
      <span className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-white/60 blur-2xl" />
      <span className="pointer-events-none absolute -bottom-12 -left-8 h-28 w-28 rounded-full bg-primary/10 blur-2xl" />
      <span className="relative text-4xl font-black tracking-tight text-primary-ink/55">
        {work.name.trim().slice(0, 1) || '作'}
      </span>
      <span className="relative mt-1.5 text-[11px] font-semibold text-primary-ink/45">{workKindLabel(work.kind)}</span>
    </div>
  )
}

export function WorkCard({ work }: { work: Work }) {
  const detailHref = `/works/${work.slug}`
  const tech = (work.tech || []).filter(Boolean)

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl border-2 border-transparent bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-primary-line hover:shadow-card-hover">
      <Link href={detailHref} className="relative block aspect-[16/10] overflow-hidden bg-surface-soft" tabIndex={-1}>
        <WorkCover work={work} />
        <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-primary-ink shadow-sm">
          {workKindLabel(work.kind)}
        </span>
        {work.featured && (
          <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-warm-soft px-2.5 py-1 text-[11px] font-bold text-warm-ink shadow-sm">
            精选
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-base font-extrabold">
            <Link href={detailHref} className="hover:text-primary-ink">
              {work.name}
            </Link>
          </h3>
          {work.year && <span className="shrink-0 text-xs font-semibold text-muted">{work.year}</span>}
        </div>

        {work.tagline && <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-body">{work.tagline}</p>}

        {tech.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {tech.slice(0, 3).map((item) => (
              <Badge key={item} tone="cream">
                {item}
              </Badge>
            ))}
            {tech.length > 3 && <Badge tone="outline">+{tech.length - 3}</Badge>}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs font-semibold">
          <Link href={detailHref} className="text-body transition group-hover:text-primary-ink">
            查看详情
            <span aria-hidden="true" className="ml-1 inline-block transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </Link>
          <a
            href={work.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-primary-ink transition hover:border-primary hover:bg-primary-soft"
          >
            访问作品
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </article>
  )
}
