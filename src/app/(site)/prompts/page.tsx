import type { Metadata } from 'next'
import Link from 'next/link'

import { PromptCard } from '@/components/prompts/PromptCard'
import { Container } from '@/components/ui/Container'
import { EmptyState } from '@/components/ui/EmptyState'
import { Pagination } from '@/components/ui/Pagination'
import { SearchInput } from '@/components/ui/SearchInput'
import { getPrompts, getTags } from '@/lib/data'

// 内容仅后台改动，ISR 5 分钟足够新鲜（后台保存后 Payload 会触发按需刷新由 revalidate 路由兜底）
export const revalidate = 300

export const metadata: Metadata = {
  title: '提示词',
  description: '可以直接复制使用的 AI 提示词，覆盖写作、学习、编程和图像。',
}

type PageProps = {
  searchParams: Promise<{ q?: string; page?: string; tag?: string }>
}

export default async function PromptsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Math.max(1, Number(params.page) || 1)
  const [prompts, tags] = await Promise.all([
    getPrompts({ q: params.q, page, limit: 12, tag: params.tag }),
    getTags(),
  ])

  return (
    <Container className="pt-6 pb-10 sm:pt-8 sm:pb-12">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">提示词</h1>
          <p className="mt-2 text-sm leading-6 text-body">
            这些是我自己常用的提示词模板。复制后按你的任务改一改，比追求“万能提示词”更有效。
          </p>
        </div>
        <div className="w-full sm:w-72">
          <SearchInput action="/prompts" defaultValue={params.q} placeholder="搜索提示词标题、简介或正文" hidden={{ tag: params.tag }} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href="/prompts"
          aria-current={!params.tag ? 'page' : undefined}
          className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
            !params.tag ? 'border border-primary-line bg-primary-soft text-primary-ink' : 'border border-line bg-white text-body hover:border-primary-line hover:text-primary-ink'
          }`}
        >
          全部
        </Link>
        {tags.map((tag) => (
          <Link
            key={tag.id}
            href={`/prompts?tag=${tag.slug}`}
            aria-current={params.tag === tag.slug ? 'page' : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              params.tag === tag.slug ? 'border border-primary-line bg-primary-soft text-primary-ink' : 'border border-line bg-white text-body hover:border-primary-line hover:text-primary-ink'
            }`}
          >
            #{tag.name}
          </Link>
        ))}
      </div>

      <div className="mt-4 text-sm text-muted">共 {prompts.totalDocs} 个提示词</div>

      {prompts.docs.length > 0 ? (
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {prompts.docs.map((prompt) => (
            <PromptCard key={prompt.id} prompt={prompt} />
          ))}
        </div>
      ) : (
        <div className="mt-6">
          <EmptyState title="还没有匹配的提示词" description="换个关键词或标签试试。" />
        </div>
      )}

      <Pagination page={prompts.page} totalPages={prompts.totalPages} basePath="/prompts" params={{ q: params.q, tag: params.tag }} />
    </Container>
  )
}
