import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { CopyButton } from '@/components/prompts/CopyButton'
import { ExampleImage } from '@/components/prompts/ExampleImage'
import { promptExampleImageUrl } from '@/components/prompts/PromptCard'
import { Badge } from '@/components/ui/Badge'
import { Container } from '@/components/ui/Container'
import { getPromptBySlug } from '@/lib/data'
import { modelLabels } from '@/lib/format'

export const dynamic = 'force-dynamic'

const getPrompt = cache(getPromptBySlug)

type PageProps = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const prompt = await getPrompt(slug)
  if (!prompt) return { title: '提示词不存在' }
  return {
    title: prompt.seoTitle || prompt.title,
    description: prompt.seoDescription || prompt.description || undefined,
  }
}

export default async function PromptDetailPage({ params }: PageProps) {
  const { slug } = await params
  const prompt = await getPrompt(slug)
  if (!prompt) notFound()

  const exampleImage = prompt.exampleImage && typeof prompt.exampleImage === 'object' ? prompt.exampleImage : null
  const exampleImageUrl = promptExampleImageUrl(prompt)

  return (
    <Container className="py-10 sm:py-14">
      <nav className="mb-6 flex flex-wrap items-center gap-2 text-xs text-muted" aria-label="面包屑">
        <Link href="/" className="hover:text-primary-ink">首页</Link>
        <span>/</span>
        <Link href="/prompts" className="hover:text-primary-ink">提示词</Link>
        <span>/</span>
        <span className="max-w-[16rem] truncate text-muted">{prompt.title}</span>
      </nav>

      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{prompt.title}</h1>
        {prompt.description && <p className="mt-3 text-sm leading-7 text-body">{prompt.description}</p>}

        <div className="mt-5 flex flex-wrap gap-2">
          {(prompt.model || []).map((model) => (
            <Badge key={model} tone="teal">{modelLabels[model] ?? model}</Badge>
          ))}
          {(prompt.tags || []).map((tag) => (
            <Badge key={typeof tag === 'object' ? tag.id : tag} tone="outline">
              #{typeof tag === 'object' ? tag.name : tag}
            </Badge>
          ))}
        </div>

        <section className="mt-8 overflow-hidden rounded-[2rem] border border-line bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-sm font-extrabold">提示词正文</h2>
            <CopyButton text={prompt.prompt} />
          </div>
          <pre
            tabIndex={0}
            aria-label="提示词正文"
            className="overflow-x-auto whitespace-pre-wrap break-words bg-[#1e293b] p-6 text-sm leading-7 text-[#f8fafc]"
          >
            {prompt.prompt}
          </pre>
        </section>

        {exampleImageUrl && (
          <div className="mt-6 overflow-hidden rounded-[2rem] border border-line bg-white shadow-card">
            <ExampleImage
              src={exampleImageUrl}
              alt={exampleImage?.alt || `${prompt.title} 示例图`}
              fallbackHref={exampleImageUrl}
              className="h-auto w-full object-cover"
            />
          </div>
        )}

        <div className="mt-6 rounded-2xl bg-surface-soft px-5 py-4 text-xs leading-6 text-body">
          提示词为个人整理，效果会因模型版本和任务不同而变化。涉及他人作品、真实人物或版权内容时，请自行确认授权。
        </div>

        <div className="mt-10 border-t border-line pt-6">
          <Link href="/prompts" className="text-sm font-semibold text-primary-ink hover:underline">← 返回提示词列表</Link>
        </div>
      </div>
    </Container>
  )
}
