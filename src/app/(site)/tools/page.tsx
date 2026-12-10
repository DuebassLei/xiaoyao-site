import type { Metadata } from 'next'
import Link from 'next/link'

import { ToolCard } from '@/components/tools/ToolCard'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { Container } from '@/components/ui/Container'
import { EmptyState } from '@/components/ui/EmptyState'
import { Pagination } from '@/components/ui/Pagination'
import { SearchInput } from '@/components/ui/SearchInput'
import { getCategories, getTools } from '@/lib/data'

// 内容仅后台改动，ISR 5 分钟足够新鲜（后台保存后 Payload 会触发按需刷新由 revalidate 路由兜底）
export const revalidate = 300

export const metadata: Metadata = {
  title: 'AI 工具',
  description: '按分类浏览 AI 工具，找到适合自己工作流的那一个。',
}

type PageProps = {
  searchParams: Promise<{ category?: string; q?: string; page?: string }>
}

export default async function ToolsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Math.max(1, Number(params.page) || 1)
  const [categories, tools] = await Promise.all([
    getCategories(),
    getTools({ category: params.category, q: params.q, page, limit: 12 }),
  ])

  const activeCategory = categories.find((item) => item.slug === params.category)

  return (
    <Container className="pt-6 pb-10 sm:pt-8 sm:pb-12">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-2xl">
          <h1 className="flex items-center gap-2.5 text-3xl font-black tracking-tight sm:text-4xl">
            {activeCategory && <CategoryIcon slug={activeCategory.slug} className="h-8 w-8 shrink-0 text-primary-ink" />}
            {activeCategory ? activeCategory.name : 'AI 工具'}
          </h1>
          <p className="mt-2 text-sm leading-6 text-body">
            {activeCategory?.description || '按分类和关键词筛选，找到真正能省时间的工具。本站只做介绍和官网链接，不提供账号、代充或破解服务。'}
          </p>
        </div>
        <div className="w-full sm:w-72">
          <SearchInput
            action="/tools"
            defaultValue={params.q}
            placeholder="搜索工具名称、简介或分类"
            hidden={{ category: params.category }}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href="/tools"
          aria-current={!params.category ? 'page' : undefined}
          className={`inline-flex items-center rounded-full px-4 py-2 text-sm font-semibold transition ${
            !params.category ? 'border border-primary-line bg-primary-soft text-primary-ink' : 'border border-line bg-white text-body hover:border-primary-line hover:text-primary-ink'
          }`}
        >
          全部
        </Link>
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/tools?category=${category.slug}`}
            aria-current={params.category === category.slug ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${
              params.category === category.slug
                ? 'border border-primary-line bg-primary-soft text-primary-ink'
                : 'border border-line bg-white text-body hover:border-primary-line hover:text-primary-ink'
            }`}
          >
            <CategoryIcon slug={category.slug} className="h-4 w-4" />
            {category.name}
          </Link>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-muted">
        <span>共 {tools.totalDocs} 个工具</span>
        {params.q && <span>关键词：{params.q}</span>}
      </div>

      {tools.docs.length > 0 ? (
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.docs.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      ) : (
        <div className="mt-6">
          <EmptyState title="没有找到匹配的工具" description="换个关键词或分类试试。" />
        </div>
      )}

      <Pagination
        page={tools.page}
        totalPages={tools.totalPages}
        basePath="/tools"
        params={{ category: params.category, q: params.q }}
      />
    </Container>
  )
}
