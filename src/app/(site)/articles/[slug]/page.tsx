import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { Markdown } from '@/components/Markdown'
import { ViewTracker } from '@/components/articles/ViewTracker'
import { buttonClass } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Container } from '@/components/ui/Container'
import { mediaUrl, getArticleBySlug } from '@/lib/data'
import { articleTypeLabels, formatDate } from '@/lib/format'

// 内容仅后台改动，ISR 5 分钟足够新鲜（后台保存后 Payload 会触发按需刷新由 revalidate 路由兜底）
export const revalidate = 300

const getArticle = cache(getArticleBySlug)

type PageProps = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const article = await getArticle(slug)
  if (!article) return { title: '文章不存在' }
  const coverUrl = mediaUrl(article.cover)
  return {
    title: article.seoTitle || article.title,
    description: article.seoDescription || article.excerpt || undefined,
    openGraph: {
      type: 'article',
      title: article.title,
      description: article.seoDescription || article.excerpt || undefined,
      publishedTime: article.publishedAt || undefined,
      images: coverUrl ? [{ url: coverUrl }] : undefined,
    },
  }
}

export default async function ArticleDetailPage({ params }: PageProps) {
  const { slug } = await params
  const article = await getArticle(slug)
  if (!article) notFound()

  const cover = mediaUrl(article.cover)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.excerpt || undefined,
    datePublished: article.publishedAt || article.createdAt,
    dateModified: article.updatedAt,
    author: { '@type': 'Person', name: '小钥' },
  }

  return (
    <Container className="py-10 sm:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav className="mb-6 flex flex-wrap items-center gap-2 text-xs text-muted" aria-label="面包屑">
        <Link href="/" className="hover:text-primary-ink">首页</Link>
        <span>/</span>
        <Link href="/articles" className="hover:text-primary-ink">文章笔记</Link>
        <span>/</span>
        <span className="max-w-[16rem] truncate text-muted">{article.title}</span>
      </nav>

      <article className="mx-auto max-w-3xl">
        <ViewTracker slug={article.slug} />
        <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">{article.title}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge tone="yellow">{articleTypeLabels[article.type || 'note'] ?? '笔记'}</Badge>
          <span className="text-xs text-muted">{formatDate(article.publishedAt || article.createdAt)}</span>
          {(article.views ?? 0) > 0 && (
            <span className="text-xs text-muted">{article.views} 次阅读</span>
          )}
        </div>
        {article.excerpt && <p className="mt-4 text-base leading-7 text-body">{article.excerpt}</p>}

        {cover && (
          <img
            src={cover}
            alt={article.title}
            loading="eager"
            className="mt-8 w-full rounded-3xl border border-line object-cover"
          />
        )}

        {article.content ? (
          <div className="mt-8 rounded-[2rem] border border-line bg-white p-6 shadow-card sm:p-9">
            <Markdown content={article.content} />
          </div>
        ) : article.externalUrl ? (
          <div className="mt-8 rounded-[2rem] border border-line bg-white p-8 text-center shadow-card">
            <p className="text-sm leading-6 text-body">这篇文章首发于公众号，全文在微信里阅读。</p>
            <a
              href={article.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${buttonClass('primary')} mt-4`}
            >
              阅读公众号原文 ↗
            </a>
          </div>
        ) : null}

        {article.tags && article.tags.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {article.tags.map((tag) => (
              <span key={typeof tag === 'object' ? tag.id : tag} className="rounded-full bg-surface-soft px-3 py-1 text-xs font-semibold text-body">
                #{typeof tag === 'object' ? tag.name : tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-10 flex items-center justify-between border-t border-line pt-6">
          <Link href="/articles" className="text-sm font-semibold text-primary-ink hover:underline">← 返回文章列表</Link>
          <Link href="/" className="text-sm text-muted hover:text-primary-ink">回到首页</Link>
        </div>
      </article>
    </Container>
  )
}
