/**
 * 内容发布 · 服务端模块（仅 /api/publisher/v1/** 使用）
 *
 * 安全要点（对应 docs/content-publisher-design.md 第 7 节）：
 * - 独立令牌 CONTENT_PUBLISH_TOKEN，不复用 PAYLOAD_SECRET / 管理员密码；未配置时默认拒绝。
 * - 恒定时间比较，长度不同直接判负（timingSafeEqual 对不同长度会抛异常）。
 * - 内存滑动窗口限流 + 请求体大小限制（在读取 body 之前生效）。
 * - 错误响应不回显令牌、堆栈或数据库细节。
 */
import { timingSafeEqual } from 'node:crypto'

import type { CollectionSlug, Payload } from 'payload'

import { KIND_REGISTRY, type Kind, type ParsedData } from './schema'

export const BODY_SIZE_LIMIT = 512 * 1024 // 512KB，兼容 10 万字符中文提示词 + JSON 编码开销
export const RATE_LIMIT_WINDOW_MS = 60_000
/** 每窗口每 IP 上限；60/min 兼容 CLI 批量导入（约 1.1s 一条），令牌认证仍是第一道防线 */
export const RATE_LIMIT_MAX = 60

export type ApiError = {
  code:
    | 'unauthorized'
    | 'forbidden'
    | 'invalid_request'
    | 'not_found'
    | 'conflict'
    | 'payload_too_large'
    | 'rate_limited'
    | 'server_error'
  message: string
  details?: string[]
  status: number
}

export function apiError(code: ApiError['code'], message: string, details?: string[]): ApiError {
  const statusMap: Record<ApiError['code'], number> = {
    unauthorized: 401,
    forbidden: 403,
    invalid_request: 400,
    not_found: 404,
    conflict: 409,
    payload_too_large: 413,
    rate_limited: 429,
    server_error: 500,
  }
  return { code, message, status: statusMap[code], details }
}

// ---- 令牌校验 ----

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

/** 校验 Bearer 令牌；未配置令牌或校验失败返回错误对象。 */
export function checkPublishToken(request: Request): ApiError | null {
  const expected = process.env.CONTENT_PUBLISH_TOKEN
  if (!expected || expected.length < 16) {
    // 未配置或过弱：默认拒绝（fail closed）
    return apiError('unauthorized', '发布令牌未配置，接口不可用')
  }
  const header = request.headers.get('authorization') ?? ''
  const match = /^Bearer\s+(.+)$/i.exec(header)
  if (!match) return apiError('unauthorized', '缺少 Authorization: Bearer 令牌')
  if (!safeEqual(match[1].trim(), expected)) return apiError('unauthorized', '发布令牌无效')
  return null
}

// ---- 限流（内存滑动窗口；进程重启即重置，可满足首期防滥用） ----

const rateBuckets = new Map<string, number[]>()

export function checkRateLimit(ip: string): ApiError | null {
  const now = Date.now()
  const bucket = (rateBuckets.get(ip) ?? []).filter(t => now - t < RATE_LIMIT_WINDOW_MS)
  if (bucket.length >= RATE_LIMIT_MAX) {
    return apiError('rate_limited', '请求过于频繁，请稍后再试')
  }
  bucket.push(now)
  rateBuckets.set(ip, bucket)
  // 防止 Map 无限增长
  if (rateBuckets.size > 1000) {
    for (const [key, times] of rateBuckets) {
      if (times.every(t => now - t >= RATE_LIMIT_WINDOW_MS)) rateBuckets.delete(key)
    }
  }
  return null
}

export function clientIpOf(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return request.headers.get('x-real-ip') ?? 'unknown'
}

// ---- 幂等键 ----

export function validateIdempotencyKey(request: Request): ApiError | string | null {
  const key = request.headers.get('idempotency-key')?.trim() ?? ''
  if (!key) return apiError('invalid_request', '缺少 Idempotency-Key 请求头（建议用 UUID）')
  if (key.length < 8 || key.length > 128 || !/^[\x21-\x7E]+$/.test(key)) {
    return apiError('invalid_request', 'Idempotency-Key 只允许 8-128 个可见 ASCII 字符')
  }
  return key
}

// ---- 关联解析 ----

export type RelationResult = { ok: true; data: ParsedData } | { ok: false; error: ApiError }

function slugOf(doc: unknown): string | undefined {
  return (doc as { slug?: string } | null | undefined)?.slug
}

/**
 * 把分类/标签 slug 解析为集合 ID。
 * 不存在、不满足发布要求时返回明确错误，绝不自动创建。
 */
export async function resolveRelations(
  payload: Payload,
  kind: Kind,
  data: ParsedData,
  entryStatus: 'draft' | 'published',
): Promise<RelationResult> {
  const spec = KIND_REGISTRY[kind]
  const resolved: ParsedData = { ...data }

  const categoryFieldMap: Partial<Record<Kind, { field: string; collection: string; relationTo: string }>> = {
    tool: { field: 'category', collection: 'categories', relationTo: 'categories' },
    resource: { field: 'category', collection: 'resource-categories', relationTo: 'resource-categories' },
  }
  const categoryMap = categoryFieldMap[kind]
  if (categoryMap && typeof data.category === 'string') {
    const found = await payload.find({
      collection: categoryMap.collection as CollectionSlug,
      where: { slug: { equals: data.category } },
      limit: 2,
      overrideAccess: true,
    })
    if (found.docs.length === 0) {
      return {
        ok: false,
        error: apiError(
          'invalid_request',
          `分类「${data.category}」不存在（${categoryMap.relationTo}），请先在后台创建；发布接口不会自动创建分类`,
        ),
      }
    }
    const doc = found.docs[0]
    if (found.docs.length > 1) {
      return {
        ok: false,
        error: apiError('conflict', `分类 slug「${data.category}」存在重复记录，请先在后台修复`),
      }
    }
    // 资源分类带 status：发布内容不允许挂在草稿分类下
    const categoryStatus = (doc as { status?: string }).status
    if (entryStatus === 'published' && categoryStatus && categoryStatus !== 'published') {
      return {
        ok: false,
        error: apiError(
          'invalid_request',
          `资源分类「${data.category}」当前是草稿状态，草稿分类不可用于发布内容；请先在后台发布该分类`,
        ),
      }
    }
    resolved.category = doc.id
  }

  if (spec.hasTags && Array.isArray(data.tags)) {
    const ids: number[] = []
    for (const tagSlug of data.tags as string[]) {
      const found = await payload.find({
        collection: 'tags',
        where: { slug: { equals: tagSlug } },
        limit: 1,
        overrideAccess: true,
      })
      const doc = found.docs[0]
      if (!doc) {
        return {
          ok: false,
          error: apiError(
            'invalid_request',
            `标签「${tagSlug}」不存在，请先在后台创建；发布接口不会自动创建标签`,
          ),
        }
      }
      ids.push(doc.id)
    }
    resolved.tags = ids
  }

  return { ok: true, data: resolved }
}

// ---- 写入 ----

export type CreateResult =
  | {
      ok: true
      entry: { id: number; kind: Kind; collection: string; slug: string; status: string; url: string | null }
    }
  | { ok: false; error: ApiError }

const PUBLIC_PATHS: Record<Kind, string> = {
  article: '/articles',
  tool: '/tools',
  resource: '/resources',
  prompt: '/prompts',
  work: '/works',
}

function publicUrl(kind: Kind, slug: string, status: string): string | null {
  if (status !== 'published') return null
  const base = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
  return `${base.replace(/\/$/, '')}${PUBLIC_PATHS[kind]}/${slug}`
}

export async function createEntry(
  payload: Payload,
  kind: Kind,
  status: 'draft' | 'published',
  data: ParsedData,
): Promise<CreateResult> {
  const spec = KIND_REGISTRY[kind]
  const slug = String(data.slug ?? '')

  // 先查一次给出更友好的冲突提示；真正的并发保护依赖数据库唯一约束（见下方 catch）
  const existing = await payload.find({
    collection: spec.collection as CollectionSlug,
    where: { slug: { equals: slug } },
    limit: 1,
    overrideAccess: true,
  })
  if (existing.docs.length > 0) {
    return {
      ok: false,
      error: apiError('conflict', `slug「${slug}」已存在于 ${spec.collection}，发布接口不会覆盖已有内容`),
    }
  }

  const createData: ParsedData = { ...data, status }
  // works 集合的字段名是 kind；内容文件/API 用 workKind 区分内容类型，写入前转换
  if (kind === 'work' && createData.workKind !== undefined) {
    createData.kind = createData.workKind
    delete createData.workKind
  }
  if (status === 'published' && !createData.publishedAt) {
    createData.publishedAt = new Date().toISOString()
  }

  try {
    // 认证与校验已在前面完成；overrideAccess 只是绕过「需登录用户」的集合级 access，
    // 字段校验与 afterChange hooks（缓存刷新）照常执行。
    const doc = await payload.create({
      collection: spec.collection as CollectionSlug,
      data: createData as never,
      overrideAccess: true,
    })
    return {
      ok: true,
      entry: {
        id: doc.id as number,
        kind,
        collection: spec.collection,
        slug: String(slugOf(doc) ?? slug),
        status,
        url: publicUrl(kind, slug, status),
      },
    }
  } catch (err) {
    const message = String((err as Error)?.message ?? err)
    // SQLite 唯一约束兜底：并发下两个请求同时通过预检查，只有一个能写入成功
    if (/UNIQUE constraint failed/i.test(message) && /slug/i.test(message)) {
      return {
        ok: false,
        error: apiError('conflict', `slug「${slug}」已存在（并发写入冲突），发布接口不会覆盖已有内容`),
      }
    }
    // Payload 字段校验失败：把可读信息透传，不暴露堆栈/SQL
    if ((err as Error)?.name === 'ValidationError' || /ValidationError/i.test(message)) {
      return { ok: false, error: apiError('invalid_request', '内容未通过集合字段校验', [message]) }
    }
    return { ok: false, error: apiError('server_error', '写入失败，请稍后重试或人工核对') }
  }
}

// ---- 导出 ----

export type ExportMaps = {
  categories: Map<number, string>
  resourceCategories: Map<number, string>
  tags: Map<number, string>
}

/** 加载关系 ID → slug 映射表（导出时把分类/标签还原为 slug）。 */
export async function loadExportMaps(payload: Payload): Promise<ExportMaps> {
  const build = async (collection: CollectionSlug): Promise<Map<number, string>> => {
    const res = await payload.find({ collection, depth: 0, limit: 500, overrideAccess: true })
    return new Map(res.docs.map(doc => [doc.id as number, String((doc as unknown as { slug?: string }).slug ?? '')]))
  }
  return {
    categories: await build('categories'),
    resourceCategories: await build('resource-categories'),
    tags: await build('tags'),
  }
}

/**
 * 集合文档 → 可再导入的结构化导出数据。
 * 只输出 schema 白名单字段：关系字段转回 slug，图片等上传字段剔除，
 * works.kind 转回文件层的 workKind，保证「导出 → validate/create 再导入」闭环。
 */
export function serializeDocForExport(
  kind: Kind,
  doc: Record<string, unknown>,
  maps: ExportMaps,
): { data: ParsedData; body: string } {
  const spec = KIND_REGISTRY[kind]
  const data: ParsedData = {}

  for (const field of spec.fields) {
    const value = doc[field.name]
    if (value === undefined || value === null || value === '') continue
    if (field.name === 'category') {
      const map = kind === 'tool' ? maps.categories : maps.resourceCategories
      const slug = map.get(Number(value))
      if (slug) data.category = slug
      continue
    }
    data[field.name] = value
  }

  if (spec.hasTags && Array.isArray(doc.tags)) {
    const slugs = (doc.tags as unknown[])
      .map(id => maps.tags.get(Number(id)))
      .filter((slug): slug is string => Boolean(slug))
    if (slugs.length > 0) data.tags = slugs
  }

  // works 集合的 kind ↔ 文件层的 workKind
  if (kind === 'work' && doc.kind) data.workKind = doc.kind

  const body =
    spec.bodyField && typeof doc[spec.bodyField] === 'string' ? (doc[spec.bodyField] as string) : ''
  return { data, body }
}
