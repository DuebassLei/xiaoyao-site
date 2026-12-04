import Link from 'next/link'

import type { Article } from '@/payload-types'
import { articleTypeLabels, formatDate } from '@/lib/format'
import { mediaUrl } from '@/lib/data'
import { Badge } from '../ui/Badge'

const coverThemes = {
  note: { surface: 'bg-primary-soft', glyph: '记', ink: 'text-primary-ink' },
  tutorial: { surface: 'bg-warm-soft', glyph: '程', ink: 'text-warm-ink' },
  guide: { surface: 'bg-surface-soft', glyph: '具', ink: 'text-body' },
}

export function ArticleCard({ article }: { article: Article }) {
  const cover = mediaUrl(article.cover)
  const type = article.type || 'note'
  const theme = coverThemes[type as keyof typeof coverThemes] || coverThemes.note
  const label = articleTypeLabels[type] ?? '笔记'
  const external = Boolean(article.externalUrl)
  const href = external ? (article.externalUrl as string) : `/articles/${article.slug}`

  return (
    <Link
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-card-hover"
    >
      <div className={`relative h-32 overflow-hidden sm:h-40 ${theme.surface}`}>
        {cover ? (
          <img
            src={cover}
            alt={article.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <>
            <span
              aria-hidden="true"
              className={`absolute -right-5 -top-12 select-none text-[10rem] font-black leading-none opacity-10 transition duration-500 group-hover:scale-105 ${theme.ink}`}
            >
              {theme.glyph}
            </span>
            <span className="absolute bottom-4 left-4 text-xs font-semibold tracking-[0.12em] text-body">
              小钥的学习记录
            </span>
          </>
        )}
        <span className="absolute left-4 top-4">
          <Badge tone="white">{label}</Badge>
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-2 text-base font-extrabold leading-6 group-hover:text-primary-ink">{article.title}</h3>
        {article.excerpt && <p className="mt-2 line-clamp-2 text-xs leading-5 text-body">{article.excerpt}</p>}
        <div className="mt-auto flex items-center justify-between pt-4 text-xs text-muted">
          <span>{formatDate(article.publishedAt || article.createdAt)}</span>
          {external ? (
            <span className="inline-flex items-center gap-1 font-semibold text-primary-ink">
              公众号原文
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <path d="M7 17 17 7M9 7h8v8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          ) : (
            <span className="font-semibold text-primary-ink transition group-hover:translate-x-0.5">阅读 →</span>
          )}
        </div>
      </div>
    </Link>
  )
}
