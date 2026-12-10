import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { Markdown } from '@/components/Markdown'
import { ToolCard } from '@/components/tools/ToolCard'
import { ToolLogo } from '@/components/tools/ToolLogo'
import { Badge } from '@/components/ui/Badge'
import { buttonClass } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { relationName, getRelatedTools, getToolBySlug, mediaUrl } from '@/lib/data'
import { formatDate, platformLabels, pricingLabels, regionLabels } from '@/lib/format'

// 内容仅后台改动，ISR 5 分钟足够新鲜（后台保存后 Payload 会触发按需刷新由 revalidate 路由兜底）
export const revalidate = 300

const getTool = cache(getToolBySlug)

type PageProps = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const tool = await getTool(slug)
  if (!tool) return { title: '工具不存在' }
  const coverUrl = mediaUrl(tool.logo)
  return {
    title: tool.seoTitle || tool.name,
    description: tool.seoDescription || tool.tagline,
    openGraph: {
      title: tool.name,
      description: tool.seoDescription || tool.tagline,
      images: coverUrl ? [{ url: coverUrl }] : undefined,
    },
  }
}

export default async function ToolDetailPage({ params }: PageProps) {
  const { slug } = await params
  const tool = await getTool(slug)
  if (!tool) notFound()

  const category = typeof tool.category === 'object' ? tool.category : null
  const related = category ? await getRelatedTools(category.id, tool.id, 3) : []

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: tool.name,
    description: tool.tagline,
    applicationCategory: 'AI Tool',
    operatingSystem: (tool.platforms || []).join(', '),
    ...(tool.pricing === 'paid'
      ? {}
      : { offers: { '@type': 'Offer', price: '0', priceCurrency: 'CNY' } }),
  }

  return (
    <Container className="py-10 sm:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav className="mb-6 flex flex-wrap items-center gap-2 text-xs text-muted" aria-label="面包屑">
        <Link href="/" className="hover:text-primary-ink">首页</Link>
        <span>/</span>
        <Link href="/tools" className="hover:text-primary-ink">AI 工具</Link>
        {category && (
          <>
            <span>/</span>
            <Link href={`/tools?category=${category.slug}`} className="hover:text-primary-ink">{category.name}</Link>
          </>
        )}
        <span>/</span>
        <span className="max-w-[14rem] truncate text-muted">{tool.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <div className="rounded-[2rem] border border-line bg-white p-6 shadow-card sm:p-8">
            <div className="flex flex-wrap items-start gap-4">
              <ToolLogo name={tool.name} logo={tool.logo} size="lg" />
              <div className="min-w-0 flex-1">
                <h1 className="text-3xl font-black tracking-tight">{tool.name}</h1>
                <p className="mt-2 text-sm leading-6 text-body">{tool.tagline}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {tool.pricing && <Badge tone="teal">{pricingLabels[tool.pricing] ?? tool.pricing}</Badge>}
                  {tool.region && <Badge tone="cream">{regionLabels[tool.region] ?? tool.region}</Badge>}
                  {category && <Badge tone="outline">{category.name}</Badge>}
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={tool.website}
                target="_blank"
                rel="nofollow noopener noreferrer"
                className={buttonClass('primary')}
              >
                访问官网 ↗
              </a>
              <Link href="/tools" className={buttonClass('secondary')}>返回工具库</Link>
            </div>
          </div>

          <section className="mt-8 rounded-[2rem] border border-line bg-white p-6 shadow-card sm:p-8">
            <h2 className="text-lg font-extrabold">关于这个工具</h2>
            <div className="mt-4">
              {tool.description ? (
                <Markdown content={tool.description} />
              ) : (
                <p className="text-sm leading-7 text-body">这个工具还没有补充详细介绍。</p>
              )}
            </div>
            {tool.tags && tool.tags.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
                {tool.tags.map((tag) => (
                  <span key={typeof tag === 'object' ? tag.id : tag} className="rounded-full bg-surface-soft px-3 py-1 text-xs font-semibold text-body">
                    #{typeof tag === 'object' ? tag.name : tag}
                  </span>
                ))}
              </div>
            )}
          </section>

        </div>

        <aside className="space-y-4">
          <div className="rounded-3xl border border-line bg-white p-5">
            <h2 className="text-sm font-extrabold">工具信息</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">分类</dt>
                <dd className="font-semibold">{relationName(tool.category) || '未分类'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">定价</dt>
                <dd className="font-semibold">{tool.pricing ? pricingLabels[tool.pricing] : '未知'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">平台</dt>
                <dd className="text-right font-semibold">
                  {(tool.platforms || []).map((item) => platformLabels[item] ?? item).join(' / ') || '未填写'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">地区</dt>
                <dd className="font-semibold">{tool.region ? regionLabels[tool.region] : '未知'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">更新</dt>
                <dd className="font-semibold">{formatDate(tool.updatedAt)}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-3xl bg-primary-soft p-5">
            <h2 className="text-sm font-extrabold text-primary-ink">使用提醒</h2>
            <p className="mt-2 text-xs leading-6 text-body">
              先用免费额度试一周，确认它真的能替代你现有的某个动作，再考虑长期使用或付费。
            </p>
          </div>

          <p className="rounded-2xl bg-surface-soft px-5 py-4 text-xs leading-6 text-body">
            本站只做工具介绍和官网链接，不提供账号代充、账号共享、破解或绕过访问限制的服务。第三方服务的价格与可用性请以官网为准。
          </p>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 text-xl font-extrabold">同类工具</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <ToolCard key={item.id} tool={item} />
            ))}
          </div>
        </section>
      )}
    </Container>
  )
}
