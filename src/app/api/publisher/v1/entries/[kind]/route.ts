/**
 * GET /api/publisher/v1/entries/[kind]
 *
 * 多条导出：分页返回指定类型的内容（含草稿），用于本地备份、批量再编辑或迁移。
 * 与新增接口共用发布令牌；仅开放五种内容集合，关系字段还原为 slug，上传字段剔除。
 * 导出文件与导入格式一致（front matter + Markdown），可直接 validate/create 再导入。
 */
import { NextResponse } from 'next/server'

import { getPayloadClient } from '@/lib/payload'
import { KIND_REGISTRY, KINDS } from '@/lib/publisher/schema'
import {
  apiError,
  checkPublishToken,
  checkRateLimit,
  clientIpOf,
  loadExportMaps,
  serializeDocForExport,
  type ApiError,
} from '@/lib/publisher/server'
import type { CollectionSlug } from 'payload'

export const dynamic = 'force-dynamic'

const KIND_SET = new Set<string>(KINDS)
const STATUS_FILTERS = new Set(['draft', 'published'])
const PAGE_LIMIT = 50

function errorResponse(error: ApiError) {
  return NextResponse.json(
    { ok: false, error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) } },
    { status: error.status },
  )
}

export async function GET(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const tokenError = checkPublishToken(request)
  if (tokenError) return errorResponse(tokenError)

  const rateError = checkRateLimit(clientIpOf(request))
  if (rateError) return errorResponse(rateError)

  const { kind } = await params
  if (!KIND_SET.has(kind)) {
    return errorResponse(apiError('invalid_request', `kind 必须是以下之一：${KINDS.join(' / ')}`))
  }
  const spec = KIND_REGISTRY[kind as keyof typeof KIND_REGISTRY]

  const url = new URL(request.url)
  const status = url.searchParams.get('status')
  if (status && !STATUS_FILTERS.has(status)) {
    return errorResponse(apiError('invalid_request', 'status 查询参数只支持 draft / published'))
  }
  const page = Math.max(1, Number(url.searchParams.get('page') ?? '1') || 1)

  try {
    const payload = await getPayloadClient()
    const result = await payload.find({
      collection: spec.collection as CollectionSlug,
      depth: 0,
      where: status ? { status: { equals: status } } : undefined,
      limit: PAGE_LIMIT,
      page,
      sort: 'slug',
      overrideAccess: true,
    })

    const maps = await loadExportMaps(payload)
    return NextResponse.json({
      ok: true,
      kind,
      page: result.page,
      totalPages: result.totalPages,
      totalDocs: result.totalDocs,
      entries: result.docs.map(doc => {
        const record = doc as unknown as Record<string, unknown>
        const serialized = serializeDocForExport(kind as keyof typeof KIND_REGISTRY, record, maps)
        return {
          slug: String(record.slug),
          status: String(record.status ?? 'published'),
          data: serialized.data,
          body: serialized.body,
        }
      }),
    })
  } catch (err) {
    console.error('[publisher/export-list]', err)
    return errorResponse(apiError('server_error', '导出失败，请稍后重试'))
  }
}
