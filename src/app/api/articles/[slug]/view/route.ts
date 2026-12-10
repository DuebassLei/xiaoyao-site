// 文章阅读计数：详情页客户端 fetch 触发，服务端自增 views。
// 页面本身是 ISR 缓存，不能在 RSC 里写库（缓存命中不执行），故独立路由。
import { NextResponse } from 'next/server'

import { getPayloadClient } from '@/lib/payload'
import { clientKey, rateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  // 同一 IP 对同一文章 1 分钟内只计 1 次，防刷新灌水
  const limit = rateLimit(clientKey(request), `view:${slug}`, 1, 60_000)
  if (!limit.ok) return NextResponse.json({ ok: true, counted: false })

  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'articles',
    where: { slug: { equals: slug }, status: { equals: 'published' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const article = found.docs[0]
  if (!article) return NextResponse.json({ ok: false, error: 'not found' }, { status: 404 })

  await payload.update({
    collection: 'articles',
    id: article.id,
    data: { views: (article.views ?? 0) + 1 },
    overrideAccess: true,
  })

  return NextResponse.json({ ok: true, counted: true })
}
