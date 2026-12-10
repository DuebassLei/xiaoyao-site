import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { ResourceCard } from '@/components/resources/ResourceCard'
import { Badge } from '@/components/ui/Badge'
import { buttonClass } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import {
  getRelatedResources,
  getResourceBySlug,
  mediaUrl,
  relationName,
  resourceHost,
} from '@/lib/data'
import { formatDate } from '@/lib/format'

// 内容仅后台改动，ISR 5 分钟足够新鲜（后台保存后 Payload 会触发按需刷新由 revalidate 路由兜底）
export const revalidate = 300

const getResource = cache(getResourceBySlug)

type PageProps = { params: Promise<{ slug: string }> }

function safeHttpUrl(value?: string | null) {
  if (!value) return null
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : null
  } catch {
    return null
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const resource = await getResource(slug)
  if (!resource) return { title: '资源不存在' }
  const logoUrl = mediaUrl(resource.logo)
  return {
    title: resource.seoTitle || resource.title,
    description: resource.seoDescription || resource.description || undefined,
    openGraph: {
      title: resource.title,
      description: resource.seoDescription || resource.description || undefined,
      images: logoUrl ? [{ url: logoUrl }] : undefined,
    },
  }
}

export default async function ResourceDetailPage({ params }: PageProps) {
  const { slug } = await params
  const resource = await getResource(slug)
  if (!resource) notFound()

  const category = typeof resource.category === 'object' ? resource.category : null
  const related = category ? await getRelatedResources(category.id, resource.id, 4) : []
  const logo = mediaUrl(resource.logo)
  const externalUrl = safeHttpUrl(resource.url)

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: resource.title,
    url: resource.url,
    ...(resource.description ? { description: resource.description } : {}),
  }

  return (
    <Container className="py-8 sm:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav className="mb-5 flex flex-wrap items-center gap-2 text-xs text-muted" aria-label="面包屑">
        <Link href="/" className="hover:text-primary-ink">首页</Link>
        <span>/</span>
        <Link href="/resources" className="hover:text-primary-ink">资源导航</Link>
        {category && (
          <>
            <span>/</span>
            <Link href={`/resources?c=${category.slug}`} className="hover:text-primary-ink">{category.name}</Link>
          </>
        )}
        <span>/</span>
        <span className="max-w-[14rem] truncate text-muted">{resource.title}</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <div className="rounded-[2rem] border border-line bg-white p-6 shadow-card sm:p-8">
            <div className="flex flex-wrap items-start gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary-soft text-2xl font-black text-primary-ink">
                {logo ? (
                  <img src={logo} alt="" className="h-full w-full object-cover" />
                ) : (
                  resource.title.slice(0, 1)
                )}
              </span>
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{resource.title}</h1>
                <p className="mt-1.5 text-sm text-muted">{resourceHost(resource.url)}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {category && <Badge tone="outline">{category.name}</Badge>}
                  {resource.featured && <Badge tone="yellow">推荐</Badge>}
                </div>
              </div>
            </div>

            {resource.description && (
              <p className="mt-6 whitespace-pre-line text-sm leading-7 text-body">{resource.description}</p>
            )}

            <div className="mt-7 flex flex-wrap gap-3">
              {externalUrl ? (
                <a
                  href={externalUrl}
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  className={buttonClass('primary')}
                >
                  前往访问 ↗
                </a>
              ) : (
                <span className={`${buttonClass('secondary')} cursor-not-allowed opacity-60`}>链接暂不可用</span>
              )}
              <Link href={category ? `/resources?c=${category.slug}` : '/resources'} className={buttonClass('secondary')}>
                返回资源导航
              </Link>
            </div>
          </div>

          {related.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-3 text-lg font-extrabold">同类资源</h2>
              <div className="space-y-3">
                {related.map((item) => (
                  <ResourceCard key={item.id} resource={item} />
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-3xl border border-line bg-white p-5">
            <h2 className="text-sm font-extrabold">资源信息</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">分类</dt>
                <dd className="text-right font-semibold">{relationName(resource.category) || '未分类'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">域名</dt>
                <dd className="text-right font-semibold">{resourceHost(resource.url)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">收录时间</dt>
                <dd className="font-semibold">{formatDate(resource.publishedAt || resource.createdAt) || '—'}</dd>
              </div>
            </dl>
          </div>

          <p className="rounded-2xl bg-surface-soft px-5 py-4 text-xs leading-6 text-body">
            本站只做网址整理和简介，不提供账号代充、共享、破解或任何绕过访问限制的服务。第三方网站的内容与可用性请以其官方为准。
          </p>
        </aside>
      </div>
    </Container>
  )
}
