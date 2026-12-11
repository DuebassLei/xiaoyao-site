/**
 * GET /api/publisher/v1/entries/[kind]/[slug]
 *
 * 单条导出：按 slug 返回一条内容（含草稿），与导入格式闭环。
 * 令牌鉴权；关系字段还原为 slug，上传字段剔除。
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

function errorResponse(error: ApiError) {
  return NextResponse.json(
    { ok: false, error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) } },
    { status: error.status },
  )
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ kind: string; slug: string }> },
) {
  const tokenError = checkPublishToken(request)
  if (tokenError) return errorResponse(tokenError)

  const rateError = checkRateLimit(clientIpOf(request))
  if (rateError) return errorResponse(rateError)

  const { kind, slug } = await params
  if (!KIND_SET.has(kind)) {
    return errorResponse(apiError('invalid_request', `kind 必须是以下之一：${KINDS.join(' / ')}`))
  }
  const spec = KIND_REGISTRY[kind as keyof typeof KIND_REGISTRY]

  try {
    const payload = await getPayloadClient()
    const result = await payload.find({
      collection: spec.collection as CollectionSlug,
      depth: 0,
      where: { slug: { equals: decodeURIComponent(slug) } },
      limit: 1,
      overrideAccess: true,
    })
    if (result.docs.length === 0) {
      return errorResponse(apiError('not_found', `未找到 ${kind} 类型下 slug 为「${slug}」的内容`))
    }

    const maps = await loadExportMaps(payload)
    const record = result.docs[0] as unknown as Record<string, unknown>
    const serialized = serializeDocForExport(kind as keyof typeof KIND_REGISTRY, record, maps)
    return NextResponse.json({
      ok: true,
      kind,
      slug: String(record.slug),
      status: String(record.status ?? 'published'),
      data: serialized.data,
      body: serialized.body,
    })
  } catch (err) {
    console.error('[publisher/export-one]', err)
    return errorResponse(apiError('server_error', '导出失败，请稍后重试'))
  }
}
