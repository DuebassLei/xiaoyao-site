import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { CopyButton } from '@/components/prompts/CopyButton'
import { ExampleImage } from '@/components/prompts/ExampleImage'
import { promptExampleImageUrl } from '@/components/prompts/PromptCard'
import { Badge } from '@/components/ui/Badge'
import { Container } from '@/components/ui/Container'
import { getPromptBySlug, mediaUrl } from '@/lib/data'
import { modelLabels } from '@/lib/format'

// 内容仅后台改动，ISR 5 分钟足够新鲜（后台保存后 Payload 会触发按需刷新由 revalidate 路由兜底）
export const revalidate = 300

const getPrompt = cache(getPromptBySlug)

type PageProps = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const prompt = await getPrompt(slug)
  if (!prompt) return { title: '提示词不存在' }
  const image = mediaUrl(prompt.exampleImage) || prompt.exampleImageUrl
  return {
    title: prompt.seoTitle || prompt.title,
    description: prompt.seoDescription || prompt.description || undefined,
    openGraph: {
      title: prompt.title,
      description: prompt.seoDescription || prompt.description || undefined,
      images: image ? [{ url: image }] : undefined,
    },
  }
}

export default async function PromptDetailPage({ params }: PageProps) {
  const { slug } = await params
  const prompt = await getPrompt(slug)
  if (!prompt) notFound()

  const exampleImage = prompt.exampleImage && typeof prompt.exampleImage === 'object' ? prompt.exampleImage : null
  const exampleImageUrl = promptExampleImageUrl(prompt)

  return (
    <Container className="py-5 sm:py-7">
      <nav className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted" aria-label="面包屑">
        <Link href="/" className="hover:text-primary-ink">首页</Link>
        <span>/</span>
        <Link href="/prompts" className="hover:text-primary-ink">提示词</Link>
        <span>/</span>
        <span className="max-w-[16rem] truncate text-muted">{prompt.title}</span>
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-2xl">
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{prompt.title}</h1>
          {prompt.description && <p className="mt-2 text-sm leading-6 text-body">{prompt.description}</p>}
        </div>

        <div className="flex flex-wrap gap-2">
          {(prompt.model || []).map((model) => (
            <Badge key={model} tone="teal">{modelLabels[model] ?? model}</Badge>
          ))}
          {(prompt.tags || []).map((tag) => (
            <Badge key={typeof tag === 'object' ? tag.id : tag} tone="outline">
              #{typeof tag === 'object' ? tag.name : tag}
            </Badge>
          ))}
        </div>
      </div>

      <section
        className={`mt-5 grid gap-4 ${
          exampleImageUrl
            ? 'lg:h-[calc(100vh-12.5rem)] lg:min-h-[30rem] lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]'
            : 'max-w-3xl'
        }`}
      >
        <div className="flex min-h-0 flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-card">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <h2 className="text-sm font-extrabold">提示词正文</h2>
            <CopyButton text={prompt.prompt} />
          </div>
          <pre
            tabIndex={0}
            aria-label="提示词正文"
            className="min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap break-words bg-[#1e293b] p-5 text-[13px] leading-6 text-[#f8fafc]"
          >
            {prompt.prompt}
          </pre>
        </div>

        {exampleImageUrl && (
          <div className="flex min-h-[16rem] items-center justify-center overflow-hidden rounded-3xl border border-line bg-surface-soft p-2.5 shadow-card lg:min-h-0">
            <ExampleImage
              src={exampleImageUrl}
              alt={exampleImage?.alt || `${prompt.title} 示例图`}
              fallbackHref={exampleImageUrl}
              className="max-h-full w-auto max-w-full rounded-2xl object-contain"
            />
          </div>
        )}
      </section>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-3xl text-xs leading-5 text-muted">
          提示词为个人整理，效果会因模型版本和任务不同而变化。涉及他人作品、真实人物或版权内容时，请自行确认授权。
        </p>
        <Link href="/prompts" className="text-sm font-semibold text-primary-ink hover:underline">← 返回提示词列表</Link>
      </div>
    </Container>
  )
}
