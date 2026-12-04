import type { Metadata } from 'next'
import Link from 'next/link'

import { ArticleCard } from '@/components/articles/ArticleCard'
import { PromptCard } from '@/components/prompts/PromptCard'
import { ToolCard } from '@/components/tools/ToolCard'
import { Container } from '@/components/ui/Container'
import { EmptyState } from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/SearchInput'
import { getArticles, getPrompts, getTools } from '@/lib/data'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '搜索',
  description: '搜索小钥的小站里的 AI 工具、提示词和文章笔记。',
}

type PageProps = { searchParams: Promise<{ q?: string }> }

export default async function SearchPage({ searchParams }: PageProps) {
  const { q = '' } = await searchParams
  const keyword = q.trim()

  const [tools, articles, prompts] = keyword
    ? await Promise.all([
        getTools({ q: keyword, limit: 6 }),
        getArticles({ q: keyword, limit: 3 }),
        getPrompts({ q: keyword, limit: 3 }),
      ])
    : [null, null, null]

  const total = (tools?.totalDocs || 0) + (articles?.totalDocs || 0) + (prompts?.totalDocs || 0)

  return (
    <Container className="pt-6 pb-10 sm:pt-8 sm:pb-12">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">搜索小站</h1>
        <p className="mt-2 text-sm text-body">工具、提示词、文章，一次搜完。</p>
        <div className="mt-5">
          <SearchInput action="/search" defaultValue={keyword} placeholder="输入关键词，比如 写作、Claude、提示词" />
        </div>
      </div>

      {!keyword && (
        <div className="mx-auto mt-8 max-w-2xl">
          <EmptyState title="输入关键词开始搜索" description="可以搜工具名称、分类、提示词标题或文章内容。" />
        </div>
      )}

      {keyword && (
        <div className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
            <p>
              关键词「<span className="font-bold text-ink">{keyword}</span>」，共找到 {total} 条结果。
            </p>
            <Link href="/search" className="font-semibold text-primary-ink hover:underline">
              清除搜索
            </Link>
          </div>

          {total === 0 && (
            <div className="mt-6">
              <EmptyState title="没有找到相关内容" description="换个更短的关键词，或者去工具库按分类逛逛。" />
            </div>
          )}

          {tools && tools.docs.length > 0 && (
            <section className="mt-8">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-extrabold">AI 工具</h2>
                <Link href={`/tools?q=${encodeURIComponent(keyword)}`} className="text-sm font-semibold text-primary-ink">查看全部 →</Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {tools.docs.map((tool) => <ToolCard key={tool.id} tool={tool} />)}
              </div>
            </section>
          )}

          {articles && articles.docs.length > 0 && (
            <section className="mt-10">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-extrabold">文章笔记</h2>
                <Link href={`/articles?q=${encodeURIComponent(keyword)}`} className="text-sm font-semibold text-primary-ink">查看全部 →</Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {articles.docs.map((article) => <ArticleCard key={article.id} article={article} />)}
              </div>
            </section>
          )}

          {prompts && prompts.docs.length > 0 && (
            <section className="mt-10">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-extrabold">提示词</h2>
                <Link href={`/prompts?q=${encodeURIComponent(keyword)}`} className="text-sm font-semibold text-primary-ink">查看全部 →</Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {prompts.docs.map((prompt) => <PromptCard key={prompt.id} prompt={prompt} />)}
              </div>
            </section>
          )}
        </div>
      )}
    </Container>
  )
}
