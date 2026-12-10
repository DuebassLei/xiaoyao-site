import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import type { Media } from '@/payload-types'

import { Markdown } from '@/components/Markdown'
import { buttonClass } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { WorkCard, WorkCover, workCoverUrl, workKindLabel } from '@/components/works/WorkCard'
import { getRelatedWorks, getWorkBySlug } from '@/lib/data'
import { formatDate } from '@/lib/format'

// 内容仅后台改动，ISR 5 分钟足够新鲜（后台保存后 Payload 会触发按需刷新由 revalidate 路由兜底）
export const revalidate = 300

const getWork = cache(getWorkBySlug)

type PageProps = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const work = await getWork(slug)
  if (!work) return { title: '作品不存在' }
  return {
    title: work.seoTitle || work.name,
    description: work.seoDescription || work.tagline || undefined,
    openGraph: {
      title: work.name,
      description: work.seoDescription || work.tagline || undefined,
      images: workCoverUrl(work) ? [{ url: workCoverUrl(work)! }] : undefined,
    },
  }
}

export default async function WorkDetailPage({ params }: PageProps) {
  const { slug } = await params
  const work = await getWork(slug)
  if (!work) notFound()

  const related = await getRelatedWorks(work.id, 3)
  const tech = (work.tech || []).filter(Boolean)
  const gallery = (work.gallery ?? []).filter((item): item is Media => typeof item === 'object' && item !== null)
  const coverUrl = workCoverUrl(work)

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: work.name,
    description: work.tagline || undefined,
    url: work.url,
    ...(work.year ? { dateCreated: work.year } : {}),
    ...(coverUrl ? { image: coverUrl } : {}),
  }

  return (
    <Container className="py-10 sm:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav className="mb-6 flex flex-wrap items-center gap-2 text-xs text-muted" aria-label="面包屑">
        <Link href="/" className="hover:text-primary-ink">首页</Link>
        <span>/</span>
        <Link href="/works" className="hover:text-primary-ink">作品集</Link>
        <span>/</span>
        <span className="max-w-[14rem] truncate">{work.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <div className="group overflow-hidden rounded-[2rem] border border-line bg-white shadow-card">
            <div className="aspect-[16/10] overflow-hidden bg-surface-soft">
              <WorkCover work={work} />
            </div>
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="rounded-full bg-primary-soft px-2.5 py-1 text-primary-ink">{workKindLabel(work.kind)}</span>
                {work.year && <span className="rounded-full bg-surface-soft px-2.5 py-1 text-body">{work.year}</span>}
                {work.featured && <span className="rounded-full bg-warm-soft px-2.5 py-1 text-warm-ink">精选</span>}
              </div>
              <h1 className="mt-3 text-3xl font-black tracking-tight">{work.name}</h1>
              {work.tagline && <p className="mt-2 text-sm leading-7 text-body">{work.tagline}</p>}

              <div className="mt-6 flex flex-wrap gap-3">
                <a href={work.url} target="_blank" rel="noopener noreferrer" className={buttonClass('primary')}>
                  访问作品 ↗
                </a>
                <Link href="/works" className={buttonClass('secondary')}>返回作品集</Link>
              </div>
            </div>
          </div>

          <section className="mt-8 rounded-[2rem] border border-line bg-white p-6 shadow-card sm:p-8">
            <h2 className="text-lg font-extrabold">作品介绍</h2>
            <div className="mt-4">
              {work.description ? (
                <Markdown content={work.description} />
              ) : (
                <p className="text-sm leading-7 text-body">这个作品还没有补充详细介绍。</p>
              )}
            </div>
          </section>

          {gallery.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-4 text-lg font-extrabold">更多截图</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {gallery.map((image) => (
                  <figure key={image.id} className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                    <img
                      src={image.sizes?.card?.url || image.url || ''}
                      alt={image.alt || `${work.name} 截图`}
                      loading="lazy"
                      className="h-auto w-full object-cover"
                    />
                    {image.caption && <figcaption className="px-4 py-3 text-xs text-muted">{image.caption}</figcaption>}
                  </figure>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-3xl border border-line bg-white p-5">
            <h2 className="text-sm font-extrabold">作品信息</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">类型</dt>
                <dd className="font-semibold">{workKindLabel(work.kind)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">年份</dt>
                <dd className="font-semibold">{work.year || '未填写'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">更新</dt>
                <dd className="font-semibold">{formatDate(work.updatedAt)}</dd>
              </div>
            </dl>

            <div className="mt-4 border-t border-line pt-4">
              <p className="text-xs font-semibold text-muted">作品地址</p>
              <a
                href={work.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 block break-all text-sm font-semibold text-primary-ink hover:underline"
              >
                {work.url}
              </a>
            </div>

            {tech.length > 0 && (
              <div className="mt-4 border-t border-line pt-4">
                <p className="text-xs font-semibold text-muted">技术栈</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {tech.map((item) => (
                    <span key={item} className="rounded-full bg-surface-soft px-3 py-1 text-xs font-semibold text-body">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <p className="rounded-2xl bg-primary-soft px-5 py-4 text-xs leading-6 text-body">
            作品由我自己独立完成，链接指向可访问的实际地址。如果打不开，可能是地址变更或服务下线，欢迎邮件告诉我。
          </p>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 text-xl font-extrabold">其他作品</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <WorkCard key={item.id} work={item} />
            ))}
          </div>
        </section>
      )}
    </Container>
  )
}
