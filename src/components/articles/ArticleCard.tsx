import Link from 'next/link'

import type { Article } from '@/payload-types'
import { articleTypeLabels, formatDate } from '@/lib/format'
import { mediaUrl } from '@/lib/data'
import { Badge } from '../ui/Badge'

const gradients = [
  'from-teal-soft via-teal to-teal-deep',
  'from-yellow via-yellow-deep to-[#e8a76a]',
  'from-[#dbeafe] via-[#93c5fd] to-[#60a5fa]',
  'from-[#fce7f3] via-[#f9a8d4] to-[#ec4899]',
]

export function ArticleCard({ article, index = 0 }: { article: Article; index?: number }) {
  const cover = mediaUrl(article.cover)

  return (
    <Link
      href={`/articles/${article.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-[0_8px_0_0_rgba(38,50,56,0.04)] transition hover:-translate-y-1 hover:shadow-[0_10px_0_0_rgba(47,158,158,0.12)]"
    >
      <div className={`relative h-40 overflow-hidden bg-gradient-to-br ${gradients[index % gradients.length]}`}>
        {cover ? (
          <img src={cover} alt={article.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
        ) : (
          <div className="flex h-full items-center justify-center text-5xl opacity-70">🐋</div>
        )}
        <span className="absolute left-4 top-4">
          <Badge tone="yellow">{articleTypeLabels[article.type || 'note'] ?? '笔记'}</Badge>
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-2 text-base font-extrabold leading-6 group-hover:text-teal-deep">{article.title}</h3>
        {article.excerpt && <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted">{article.excerpt}</p>}
        <div className="mt-auto flex items-center justify-between pt-4 text-xs text-muted">
          <span>{formatDate(article.publishedAt || article.createdAt)}</span>
          <span className="font-semibold text-teal-deep">阅读 →</span>
        </div>
      </div>
    </Link>
  )
}
