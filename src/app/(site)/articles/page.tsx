import type { Metadata } from 'next'

import { ArticleCard } from '@/components/articles/ArticleCard'
import { Container } from '@/components/ui/Container'
import { EmptyState } from '@/components/ui/EmptyState'
import { Pagination } from '@/components/ui/Pagination'
import { SearchInput } from '@/components/ui/SearchInput'
import { getArticles } from '@/lib/data'

// 内容仅后台改动，ISR 5 分钟足够新鲜（后台保存后 Payload 会触发按需刷新由 revalidate 路由兜底）
export const revalidate = 300

export const metadata: Metadata = {
  title: '文章笔记',
  description: 'AI 工具使用心得、提示词技巧和学习笔记。',
}

type PageProps = {
  searchParams: Promise<{ q?: string; page?: string }>
}

export default async function ArticlesPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Math.max(1, Number(params.page) || 1)
  const articles = await getArticles({ q: params.q, page, limit: 9 })

  return (
    <Container className="pt-6 pb-10 sm:pt-8 sm:pb-12">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">文章笔记</h1>
          <p className="mt-2 text-sm leading-6 text-body">
            记录工具使用心得、提示词写法和学习过程。都是个人经验，不一定适合所有人，但希望对你有一点帮助。
          </p>
        </div>
        <div className="w-full sm:w-72">
          <SearchInput action="/articles" defaultValue={params.q} placeholder="搜索文章标题或内容" />
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between text-sm text-muted">
        <span>共 {articles.totalDocs} 篇</span>
        {params.q && <span>关键词：{params.q}</span>}
      </div>

      {articles.docs.length > 0 ? (
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {articles.docs.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
      ) : (
        <div className="mt-6">
          <EmptyState title="还没有匹配的文章" description="换个关键词试试。" />
        </div>
      )}

      <Pagination page={articles.page} totalPages={articles.totalPages} basePath="/articles" params={{ q: params.q }} />
    </Container>
  )
}
