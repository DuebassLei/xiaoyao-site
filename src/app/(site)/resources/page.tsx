import type { Metadata } from 'next'
import Link from 'next/link'

import { ResourceCard } from '@/components/resources/ResourceCard'
import { ResourceTree } from '@/components/resources/ResourceTree'
import { Container } from '@/components/ui/Container'
import { EmptyState } from '@/components/ui/EmptyState'
import { Pagination } from '@/components/ui/Pagination'
import { SearchInput } from '@/components/ui/SearchInput'
import { getResourceCategoryTree, getResources } from '@/lib/data'

// 内容仅后台改动，ISR 5 分钟足够新鲜（后台保存后 Payload 会触发按需刷新由 revalidate 路由兜底）
export const revalidate = 300

export const metadata: Metadata = {
  title: '资源导航',
  description: '按影视、音乐、技能、工具、学习等分类整理的常用网站导航，点进详情页可跳转官方地址。',
}

type PageProps = {
  searchParams: Promise<{ c?: string; q?: string; page?: string }>
}

export default async function ResourcesPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Math.max(1, Number(params.page) || 1)
  const [categories, resources] = await Promise.all([
    getResourceCategoryTree(),
    getResources({ category: params.c, q: params.q, page, limit: 24 }),
  ])

  const flatCategories = categories.flatMap((root) => [root, ...root.children])
  const activeCategory = flatCategories.find((item) => item.slug === params.c)

  return (
    <Container className="pt-6 pb-10 sm:pt-8 sm:pb-12">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-2xl">
          <h1 className="flex items-center gap-2.5 text-3xl font-black tracking-tight sm:text-4xl">
            {activeCategory && <span aria-hidden="true">{activeCategory.icon || '🔗'}</span>}
            {activeCategory ? activeCategory.name : '资源导航'}
          </h1>
          <p className="mt-2 text-sm leading-6 text-body">
            {activeCategory?.description ||
              '把常用的网站按影视、音乐、技能、工具、学习等分类收在一起，点进详情页可查看简介并跳转官方地址。'}
          </p>
        </div>
        <div className="w-full sm:w-72">
          <SearchInput
            action="/resources"
            defaultValue={params.q}
            placeholder="搜索资源名称或简介"
            hidden={{ c: params.c }}
          />
        </div>
      </div>

      <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
        <Link
          href="/resources"
          aria-current={!params.c ? 'page' : undefined}
          className={`inline-flex shrink-0 items-center rounded-full px-4 py-2 text-sm font-semibold transition ${
            !params.c
              ? 'border border-primary-line bg-primary-soft text-primary-ink'
              : 'border border-line bg-white text-body hover:border-primary-line hover:text-primary-ink'
          }`}
        >
          全部
        </Link>
        {flatCategories.map((category) => (
          <Link
            key={category.id}
            href={`/resources?c=${category.slug}`}
            aria-current={params.c === category.slug ? 'page' : undefined}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${
              params.c === category.slug
                ? 'border border-primary-line bg-primary-soft text-primary-ink'
                : 'border border-line bg-white text-body hover:border-primary-line hover:text-primary-ink'
            }`}
          >
            <span aria-hidden="true">{category.icon || '🔗'}</span>
            {category.name}
          </Link>
        ))}
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-3xl border border-line bg-white p-3 shadow-card">
            <ResourceTree categories={categories} activeSlug={params.c} />
          </div>
        </aside>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
            <span>共 {resources.totalDocs} 条资源</span>
            {params.q && <span>关键词：{params.q}</span>}
          </div>

          {resources.docs.length > 0 ? (
            <div className="mt-3 space-y-3">
              {resources.docs.map((resource) => (
                <ResourceCard key={resource.id} resource={resource} />
              ))}
            </div>
          ) : (
            <div className="mt-6">
              <EmptyState title="没有找到匹配的资源" description="换个关键词或分类试试。" />
            </div>
          )}

          <Pagination
            page={resources.page}
            totalPages={resources.totalPages}
            basePath="/resources"
            params={{ c: params.c, q: params.q }}
          />
        </div>
      </div>
    </Container>
  )
}
