// 后台内容变更后的按缓存刷新入口。
// Payload 的 afterChange hook 调用本路由（带内部密钥），立即失效前台 ISR 缓存，
// 无需等待 5 分钟自然过期。密钥校验防止外部任意刷缓存。
import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const PATHS = [
  '/',
  '/articles',
  '/tools',
  '/prompts',
  '/resources',
  '/works',
]

export async function POST(request: Request) {
  const secret = request.headers.get('x-revalidate-secret')
  const expected = process.env.PAYLOAD_SECRET || ''
  if (!expected || secret !== expected) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  }

  for (const p of PATHS) revalidatePath(p)
  // 列表页缓存可能包含详情链接，详情页带 5 分钟兜底过期
  revalidatePath('/articles/[slug]', 'page')
  revalidatePath('/tools/[slug]', 'page')
  revalidatePath('/prompts/[slug]', 'page')
  revalidatePath('/resources/[slug]', 'page')
  revalidatePath('/works/[slug]', 'page')

  return NextResponse.json({ ok: true, revalidated: PATHS.length })
}
