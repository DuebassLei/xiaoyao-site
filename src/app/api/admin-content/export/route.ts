/**
 * 后台内容批量导出（admin/editor 会话鉴权）：
 * POST JSON { kind: 'article'|'tool'|'resource'|'prompt'|'work'|'all', slugs?: string[] }
 * - kind 为单类型时，slugs 缺省导出全部、给定时导出指定条目（单条/多条）
 * - kind 为 'all' 时导出五类内容全部
 * 响应：zip 压缩包（<kind>/<slug>.md），文件可直接再导入（与发布接口同一套校验）。
 */
import { NextResponse } from 'next/server'
import type { CollectionSlug, Where } from 'payload'

import { getPayloadClient } from '@/lib/payload'
import { clientKey, rateLimit } from '@/lib/rate-limit'
import { KINDS, KIND_REGISTRY, type Kind } from '@/lib/publisher/schema'
import { loadExportMaps, serializeDocForExport } from '@/lib/publisher/server'
import { toContentFile } from '@/lib/publisher/serialize'
import { createZips, type ZipInput } from '@/lib/publisher/zip'

export const runtime = 'nodejs'

const KIND_SET = new Set<string>(KINDS)
const MAX_SLUGS = 200
const PAGE_SIZE = 500

function stampOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`
}

export async function POST(request: Request) {
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: request.headers })
  if (!user) return NextResponse.json({ error: '请先登录。' }, { status: 401 })
  if (user.role !== 'admin' && user.role !== 'editor') {
    return NextResponse.json({ error: '当前账号没有导出权限。' }, { status: 403 })
  }

  const limit = rateLimit(clientKey(request, user.id), 'admin-content-export', 10, 60_000)
  if (!limit.ok) {
    return NextResponse.json(
      { error: `导出过于频繁，请 ${limit.retryAfterSeconds} 秒后再试。` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    )
  }

  let body: { kind?: unknown; slugs?: unknown }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return NextResponse.json({ error: '请求体必须是 JSON。' }, { status: 400 })
  }

  const kind = typeof body.kind === 'string' ? body.kind : ''
  if (kind !== 'all' && !KIND_SET.has(kind)) {
    return NextResponse.json(
      { error: `kind 取值无效，允许：all / ${KINDS.join(' / ')}` },
      { status: 400 },
    )
  }

  const slugs = Array.isArray(body.slugs)
    ? [...new Set(
        (body.slugs as unknown[])
          .filter((s): s is string => typeof s === 'string')
          .map(s => s.trim())
          .filter(Boolean),
      )]
    : []
  if (slugs.length > MAX_SLUGS) {
    return NextResponse.json({ error: `单次最多导出 ${MAX_SLUGS} 条指定条目。` }, { status: 400 })
  }
  if (kind === 'all' && slugs.length > 0) {
    return NextResponse.json({ error: '导出全部类型时不支持按 slug 过滤。' }, { status: 400 })
  }

  const maps = await loadExportMaps(payload)
  const kindsToExport = kind === 'all' ? KINDS : [kind as Kind]
  const files: ZipInput[] = []

  for (const k of kindsToExport) {
    const spec = KIND_REGISTRY[k]
    const where: Where | undefined =
      slugs.length > 0 ? { slug: { in: slugs } } : undefined
    let page = 1
    for (;;) {
      const res = await payload.find({
        collection: spec.collection as CollectionSlug,
        depth: 0,
        limit: PAGE_SIZE,
        page,
        sort: 'id',
        where,
        overrideAccess: true,
      })
      for (const doc of res.docs) {
        const record = doc as unknown as Record<string, unknown>
        const slug = String(record.slug ?? '')
        if (!slug) continue
        const { data, body: contentBody } = serializeDocForExport(k, record, maps)
        files.push({
          name: `${k}/${slug}.md`,
          data: Buffer.from(toContentFile(k, data, contentBody), 'utf8'),
        })
      }
      if (!res.hasNextPage) break
      page += 1
    }
  }

  if (files.length === 0) {
    return NextResponse.json({ error: '没有匹配到可导出的内容。' }, { status: 404 })
  }

  const zip = createZips(files)
  return new NextResponse(new Uint8Array(zip), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="xiaoyao-export-${stampOf(new Date())}.zip"`,
      'Content-Length': String(zip.length),
      'Cache-Control': 'no-store',
    },
  })
}
