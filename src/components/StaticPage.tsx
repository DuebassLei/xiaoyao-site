import { notFound } from 'next/navigation'

import { Markdown } from '@/components/Markdown'
import { Container } from '@/components/ui/Container'
import { getPageBySlug } from '@/lib/data'
import { formatDate } from '@/lib/format'

export async function StaticPage({ slug, fallbackTitle }: { slug: string; fallbackTitle: string }) {
  const page = await getPageBySlug(slug)
  if (!page) notFound()

  return (
    <Container className="py-10 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-deep">About</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{page.title || fallbackTitle}</h1>
        <p className="mt-3 text-xs text-muted">更新于 {formatDate(page.updatedAt)}</p>
        <div className="mt-8 rounded-[2rem] border border-line bg-white p-6 sm:p-9">
          <Markdown content={page.content} />
        </div>
      </div>
    </Container>
  )
}
