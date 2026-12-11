/**
 * GET /api/publisher/v1/metadata
 *
 * 发布前查询元数据：受支持的类型、工具分类、资源分类（含父级）、标签、枚举。
 * 鉴权与发布接口相同（独立发布令牌），只返回公开分类/标签的必要字段。
 * 结果可能过期：正式写入时服务端仍会重新校验分类/标签与枚举。
 */
import { NextResponse } from 'next/server'

import { getPayloadClient } from '@/lib/payload'
import { KIND_REGISTRY, KINDS } from '@/lib/publisher/schema'
import {
  apiError,
  checkPublishToken,
  checkRateLimit,
  clientIpOf,
  type ApiError,
} from '@/lib/publisher/server'

export const dynamic = 'force-dynamic'

const MAX_ITEMS = 200

function errorResponse(error: ApiError) {
  return NextResponse.json({ ok: false, error: { code: error.code, message: error.message } }, { status: error.status })
}

export async function GET(request: Request) {
  const tokenError = checkPublishToken(request)
  if (tokenError) return errorResponse(tokenError)

  const rateError = checkRateLimit(clientIpOf(request))
  if (rateError) return errorResponse(rateError)

  try {
    const payload = await getPayloadClient()

    const categories = await payload.find({
      collection: 'categories',
      limit: MAX_ITEMS,
      sort: 'sort',
      overrideAccess: true,
    })
    const resourceCategories = await payload.find({
      collection: 'resource-categories',
      where: { status: { equals: 'published' } },
      limit: MAX_ITEMS,
      sort: 'sort',
      overrideAccess: true,
    })
    const tags = await payload.find({ collection: 'tags', limit: MAX_ITEMS, sort: 'slug', overrideAccess: true })

    return NextResponse.json({
      ok: true,
      kinds: KINDS.map(kind => {
        const spec = KIND_REGISTRY[kind]
        return {
          kind: spec.kind,
          label: spec.label,
          collection: spec.collection,
          bodyField: spec.bodyField,
          hasTags: spec.hasTags,
          required: spec.fields.filter(f => f.required).map(f => f.name),
          enums: Object.fromEntries(
            spec.fields.filter(f => f.kind === 'enum' || f.kind === 'enumArray').map(f => [f.name, f.options]),
          ),
        }
      }),
      categories: categories.docs.map(doc => ({
        slug: doc.slug,
        name: doc.name,
        usedFor: ['tool'],
      })),
      resourceCategories: resourceCategories.docs.map(doc => ({
        slug: doc.slug,
        name: doc.name,
        parent: doc.parent && typeof doc.parent === 'object' ? doc.parent.slug : (doc.parent as number | null),
        usedFor: ['resource'],
      })),
      tags: tags.docs.map(doc => ({ slug: doc.slug, name: doc.name })),
      notes: {
        autoCreate: '分类与标签不会自动创建；不存在的 slug 会导致 400',
        staleness: '元数据可能过期，正式写入时服务端会重新校验',
      },
    })
  } catch (err) {
    console.error('[publisher/metadata]', err)
    const error = apiError('server_error', '查询元数据失败，请稍后重试')
    return errorResponse(error)
  }
}
