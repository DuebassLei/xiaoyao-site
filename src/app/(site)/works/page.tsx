import type { Metadata } from 'next'

import { Container } from '@/components/ui/Container'
import { EmptyState } from '@/components/ui/EmptyState'
import { Pagination } from '@/components/ui/Pagination'
import { WorkCard } from '@/components/works/WorkCard'
import { getSiteSettings, getWorks } from '@/lib/data'

// 内容仅后台改动，ISR 5 分钟足够新鲜（后台保存后 Payload 会触发按需刷新由 revalidate 路由兜底）
export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings()
  return {
    title: settings.worksTitle || '作品集',
    description: settings.worksIntro || '我自己做的项目、小程序和设计作品，点进去可以直接访问。',
  }
}

type PageProps = {
  searchParams: Promise<{ page?: string }>
}

export default async function WorksPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Math.max(1, Number(params.page) || 1)
  const [settings, works] = await Promise.all([getSiteSettings(), getWorks({ page, limit: 12 })])

  return (
    <Container className="pt-6 pb-10 sm:pt-8 sm:pb-12">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{settings.worksTitle || '作品集'}</h1>
        <p className="mt-2 text-sm leading-6 text-body">
          {settings.worksIntro || '这里放我自己做的东西：网站、小程序、开源小项目，以及一些视觉上的尝试。'}
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between text-sm text-muted">
        <span>共 {works.totalDocs} 个作品</span>
      </div>

      {works.docs.length > 0 ? (
        <div className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {works.docs.map((work) => (
            <WorkCard key={work.id} work={work} />
          ))}
        </div>
      ) : (
        <div className="mt-6">
          <EmptyState title="还没有发布作品" description="作品会在后台「作品集」里配置，发布后就会出现在这里。" />
        </div>
      )}

      <Pagination page={works.page} totalPages={works.totalPages} basePath="/works" />
    </Container>
  )
}
