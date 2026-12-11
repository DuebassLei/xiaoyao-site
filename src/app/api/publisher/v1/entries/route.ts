/**
 * POST /api/publisher/v1/entries
 *
 * 新增单条内容（文章/AI 工具/资源/提示词/作品），默认草稿，公开发布必须显式传 status: "published"。
 *
 * 首期幂等边界（见 docs/content-publisher-design.md 5.3）：
 * - 要求携带 Idempotency-Key（仅透传回显，未持久化，不构成完整幂等）。
 * - 同集合 slug 冲突一律 409，不覆盖已有内容；依赖数据库唯一约束防并发。
 * - 网络超时后不得换新 key 盲目重试，应先用 check/后台人工核对是否已写入。
 */
import { NextResponse } from 'next/server'

import { getPayloadClient } from '@/lib/payload'
import { KIND_REGISTRY, KINDS, STATUSES, validateData, type Kind } from '@/lib/publisher/schema'
import {
  BODY_SIZE_LIMIT,
  apiError,
  checkPublishToken,
  checkRateLimit,
  clientIpOf,
  createEntry,
  resolveRelations,
  validateIdempotencyKey,
  type ApiError,
} from '@/lib/publisher/server'

export const dynamic = 'force-dynamic'

const KIND_SET = new Set<string>(KINDS)
const STATUS_SET = new Set<string>(STATUSES)

function errorResponse(error: ApiError) {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    },
    { status: error.status },
  )
}

export async function POST(request: Request) {
  const tokenError = checkPublishToken(request)
  if (tokenError) return errorResponse(tokenError)

  const rateError = checkRateLimit(clientIpOf(request))
  if (rateError) return errorResponse(rateError)

  // 请求体大小限制必须在读取/解析 body 之前生效
  const contentLength = Number(request.headers.get('content-length') ?? '0')
  if (contentLength > BODY_SIZE_LIMIT) {
    return errorResponse(apiError('payload_too_large', `请求体超过 ${BODY_SIZE_LIMIT} 字节上限`))
  }

  const idempotency = validateIdempotencyKey(request)
  if (idempotency && typeof idempotency !== 'string') return errorResponse(idempotency)

  let bodyText: string
  try {
    bodyText = await request.text()
  } catch {
    return errorResponse(apiError('invalid_request', '无法读取请求体'))
  }
  if (Buffer.byteLength(bodyText, 'utf8') > BODY_SIZE_LIMIT) {
    return errorResponse(apiError('payload_too_large', `请求体超过 ${BODY_SIZE_LIMIT} 字节上限`))
  }

  let parsedBody: unknown
  try {
    parsedBody = JSON.parse(bodyText)
  } catch {
    return errorResponse(apiError('invalid_request', '请求体不是合法 JSON'))
  }
  if (!parsedBody || typeof parsedBody !== 'object' || Array.isArray(parsedBody)) {
    return errorResponse(apiError('invalid_request', '请求体必须是 JSON 对象'))
  }
  const body = parsedBody as Record<string, unknown>

  // ---- kind / status：都必须显式提供，不依赖模型默认值 ----
  const kind = typeof body.kind === 'string' ? body.kind.trim() : ''
  if (!KIND_SET.has(kind)) {
    return errorResponse(apiError('invalid_request', `kind 必须是以下之一：${KINDS.join(' / ')}`))
  }
  const status = typeof body.status === 'string' ? body.status.trim() : ''
  if (!STATUS_SET.has(status)) {
    return errorResponse(
      apiError('invalid_request', 'status 必须显式传入 "draft" 或 "published"，不支持依赖默认值'),
    )
  }
  if (!body.data || typeof body.data !== 'object' || Array.isArray(body.data)) {
    return errorResponse(apiError('invalid_request', '缺少 data 对象'))
  }

  try {
    const payload = await getPayloadClient()

    // 1. 字段白名单与本地校验（与服务端规则同源）
    const validation = validateData(kind as Kind, body.data as Record<string, unknown>, null)
    if (!validation.ok) {
      return errorResponse(apiError('invalid_request', '内容校验失败', validation.errors))
    }

    // 2. 关联解析：分类/标签 slug → ID；不存在即 400，不自动创建
    const relations = await resolveRelations(payload, kind as Kind, validation.data, status as 'draft' | 'published')
    if (!relations.ok) return errorResponse(relations.error)

    // 3. 写入（slug 冲突保护 + 唯一约束兜底）
    const result = await createEntry(payload, kind as Kind, status as 'draft' | 'published', relations.data)
    if (!result.ok) return errorResponse(result.error)

    const spec = KIND_REGISTRY[kind as Kind]
    return NextResponse.json(
      {
        ok: true,
        action: 'created',
        idempotencyKey: idempotency || undefined,
        entry: {
          id: result.entry.id,
          kind: result.entry.kind,
          collection: result.entry.collection,
          title: String(relations.data[spec.titleField] ?? ''),
          slug: result.entry.slug,
          status: result.entry.status,
          url: result.entry.url,
        },
      },
      { status: 201 },
    )
  } catch (err) {
    console.error('[publisher/entries]', err)
    return errorResponse(apiError('server_error', '写入失败，请稍后重试或人工核对'))
  }
}
