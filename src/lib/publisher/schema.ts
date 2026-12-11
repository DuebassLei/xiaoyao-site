/**
 * 内容发布 · 共享类型注册表
 *
 * 服务端 API（/api/publisher/v1/**）和本地 CLI 共用同一份校验规则，
 * 保证「接口白名单校验不弱于 Payload 模型校验」。
 *
 * 枚举值与 src/collections/** 的集合定义一一对应；改动集合字段时必须同步本文件。
 * 文件级字段用 camelCase（workKind → works.kind），与内容类型 kind: work 区分。
 */

export const KINDS = ['article', 'tool', 'resource', 'prompt', 'work'] as const
export type Kind = (typeof KINDS)[number]

export const STATUSES = ['draft', 'published'] as const
export type PublishStatus = (typeof STATUSES)[number]

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
/** 文章/提示词简介、资源简介等正文类短字段上限 */
export const SHORT_TEXT_MAX = 300
export const SEO_DESCRIPTION_MAX = 200
/** 提示词正文上限，与 Prompts 集合 maxLength 对齐 */
export const PROMPT_BODY_MAX = 100_000

export type FieldKind = 'text' | 'textArray' | 'enum' | 'enumArray' | 'url' | 'body'

export type FieldSpec = {
  /** Payload 集合上的真实字段名 */
  name: string
  kind: FieldKind
  required?: boolean
  maxLength?: number
  options?: readonly string[]
  /** 枚举默认值（仅提示用途，服务端不隐式填充） */
  default?: string
  /** 本字段是否出现在响应摘要里 */
  summary?: boolean
}

export type KindSpec = {
  kind: Kind
  label: string
  collection: string
  /** Payload 集合上的标题字段（tool/work 用 name，其余用 title） */
  titleField: string
  /** 正文映射；resource 无正文，非空报错 */
  bodyField: 'content' | 'description' | 'prompt' | 'description' | null
  fields: FieldSpec[]
  /** 是否支持 tags 关联 */
  hasTags: boolean
}

const enumField = (name: string, options: readonly string[], extra?: Partial<FieldSpec>): FieldSpec => ({
  name,
  kind: 'enum',
  options,
  summary: true,
  ...extra,
})

const ARTICLE_TYPES = ['note', 'tutorial', 'guide'] as const
const TOOL_PRICING = ['free', 'freemium', 'paid', 'open-source'] as const
const TOOL_PLATFORMS = ['web', 'ios', 'android', 'desktop', 'api', 'extension'] as const
const TOOL_REGIONS = ['cn', 'global'] as const
const PROMPT_MODELS = ['general', 'chatgpt', 'claude', 'gemini', 'deepseek', 'midjourney', 'video'] as const
const WORK_KINDS = ['website', 'miniprogram', 'open-source', 'design', 'other'] as const

export const KIND_REGISTRY: Record<Kind, KindSpec> = {
  article: {
    kind: 'article',
    label: '文章笔记',
    collection: 'articles',
    titleField: 'title',
    bodyField: 'content',
    hasTags: true,
    fields: [
      { name: 'title', kind: 'text', required: true, maxLength: 200, summary: true },
      { name: 'slug', kind: 'text', required: true, maxLength: 100, summary: true },
      enumField('type', ARTICLE_TYPES, { default: 'note' }),
      { name: 'excerpt', kind: 'text', maxLength: SHORT_TEXT_MAX, summary: true },
      // externalUrl 与 content（正文）至少一个
      { name: 'externalUrl', kind: 'url', summary: true },
      { name: 'seoTitle', kind: 'text', maxLength: 200 },
      { name: 'seoDescription', kind: 'text', maxLength: SEO_DESCRIPTION_MAX },
    ],
  },
  tool: {
    kind: 'tool',
    label: 'AI 工具',
    collection: 'tools',
    titleField: 'name',
    bodyField: 'description',
    hasTags: true,
    fields: [
      { name: 'name', kind: 'text', required: true, maxLength: 200, summary: true },
      { name: 'slug', kind: 'text', required: true, maxLength: 100, summary: true },
      { name: 'tagline', kind: 'text', required: true, maxLength: 200, summary: true },
      { name: 'website', kind: 'url', required: true, summary: true },
      // categories 集合的 slug，服务端解析为 ID
      { name: 'category', kind: 'text', required: true, maxLength: 100, summary: true },
      enumField('pricing', TOOL_PRICING, { default: 'freemium' }),
      { name: 'platforms', kind: 'enumArray', options: TOOL_PLATFORMS, summary: true },
      enumField('region', TOOL_REGIONS, { default: 'global' }),
      { name: 'seoTitle', kind: 'text', maxLength: 200 },
      { name: 'seoDescription', kind: 'text', maxLength: SEO_DESCRIPTION_MAX },
    ],
  },
  resource: {
    kind: 'resource',
    label: '资源导航',
    collection: 'resources',
    titleField: 'title',
    bodyField: null,
    hasTags: false,
    fields: [
      { name: 'title', kind: 'text', required: true, maxLength: 200, summary: true },
      { name: 'slug', kind: 'text', required: true, maxLength: 100, summary: true },
      { name: 'url', kind: 'url', required: true, summary: true },
      // resource-categories 集合的 slug，服务端解析为 ID
      { name: 'category', kind: 'text', required: true, maxLength: 100, summary: true },
      { name: 'description', kind: 'text', maxLength: SHORT_TEXT_MAX, summary: true },
      { name: 'seoTitle', kind: 'text', maxLength: 200 },
      { name: 'seoDescription', kind: 'text', maxLength: SEO_DESCRIPTION_MAX },
    ],
  },
  prompt: {
    kind: 'prompt',
    label: '提示词',
    collection: 'prompts',
    titleField: 'title',
    bodyField: 'prompt',
    hasTags: true,
    fields: [
      { name: 'title', kind: 'text', required: true, maxLength: 200, summary: true },
      { name: 'slug', kind: 'text', required: true, maxLength: 100, summary: true },
      { name: 'description', kind: 'text', maxLength: SHORT_TEXT_MAX, summary: true },
      { name: 'model', kind: 'enumArray', options: PROMPT_MODELS, summary: true },
      { name: 'seoTitle', kind: 'text', maxLength: 200 },
      { name: 'seoDescription', kind: 'text', maxLength: SEO_DESCRIPTION_MAX },
    ],
  },
  work: {
    kind: 'work',
    label: '作品',
    collection: 'works',
    titleField: 'name',
    bodyField: 'description',
    hasTags: false,
    fields: [
      { name: 'name', kind: 'text', required: true, maxLength: 200, summary: true },
      { name: 'slug', kind: 'text', required: true, maxLength: 100, summary: true },
      { name: 'tagline', kind: 'text', maxLength: 200, summary: true },
      { name: 'url', kind: 'url', required: true, summary: true },
      // 文件里叫 workKind，映射到 works.kind
      enumField('workKind', WORK_KINDS, { default: 'website' }),
      { name: 'tech', kind: 'textArray', summary: true },
      { name: 'year', kind: 'text', maxLength: 10 },
      { name: 'seoTitle', kind: 'text', maxLength: 200 },
      { name: 'seoDescription', kind: 'text', maxLength: SEO_DESCRIPTION_MAX },
    ],
  },
}

export type ParsedData = Record<string, unknown>

export type ValidationResult = {
  ok: boolean
  errors: string[]
  /** 校验通过时：去空格后的规范化数据（不含 tags/category 解析，服务端做） */
  data: ParsedData
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

/** 纯本地校验（不访问数据库）。CLI 与服务端共用。 */
export function validateData(kind: Kind, raw: ParsedData, body: string | null): ValidationResult {
  const spec = KIND_REGISTRY[kind]
  const errors: string[] = []
  const data: ParsedData = {}

  const knownFields = new Set(spec.fields.map(f => f.name))
  if (spec.hasTags) knownFields.add('tags')
  // 正文映射字段（content/description/prompt）允许出现在 data 里：
  // API 调用把 Markdown 正文作为字段传入，CLI 则放在 front matter 之后的正文区
  if (spec.bodyField) knownFields.add(spec.bodyField)
  for (const key of Object.keys(raw)) {
    if (!knownFields.has(key)) errors.push(`字段「${key}」不是 ${spec.label} 支持的字段（拒绝未识别字段，防止拼写错误静默丢失）`)
  }

  const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

  for (const field of spec.fields) {
    const value = raw[field.name]
    if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
      if (field.required) errors.push(`缺少必填字段「${field.name}」`)
      continue
    }
    switch (field.kind) {
      case 'text': {
        if (typeof value !== 'string') {
          errors.push(`字段「${field.name}」必须是字符串`)
          continue
        }
        const v = text(value)
        if (field.maxLength && v.length > field.maxLength) {
          errors.push(`字段「${field.name}」超过 ${field.maxLength} 字符上限（当前 ${v.length}）`)
          continue
        }
        data[field.name] = v
        break
      }
      case 'textArray': {
        if (!Array.isArray(value) || value.some(v => typeof v !== 'string' || !text(v))) {
          errors.push(`字段「${field.name}」必须是字符串数组`)
          continue
        }
        data[field.name] = (value as string[]).map(text)
        break
      }
      case 'enum': {
        const v = text(value)
        if (!field.options?.includes(v)) {
          errors.push(`字段「${field.name}」取值 ${v || '（空）'} 不在允许范围：${field.options?.join(' / ')}`)
          continue
        }
        data[field.name] = v
        break
      }
      case 'enumArray': {
        if (!Array.isArray(value) || value.some(v => typeof v !== 'string')) {
          errors.push(`字段「${field.name}」必须是字符串数组`)
          continue
        }
        const list = (value as string[]).map(text)
        const invalid = list.filter(v => !field.options?.includes(v))
        if (invalid.length > 0) {
          errors.push(
            `字段「${field.name}」含不支持的取值 ${invalid.join(' / ')}，允许值：${field.options?.join(' / ')}`,
          )
          continue
        }
        data[field.name] = list
        break
      }
      case 'url': {
        const v = text(value)
        if (!isHttpUrl(v)) {
          errors.push(`字段「${field.name}」必须是 http(s) 开头的完整链接`)
          continue
        }
        data[field.name] = v
        break
      }
      case 'body':
        data[field.name] = value
        break
    }
  }

  // tags：slug 数组（解析为 ID 由服务端完成）
  if (spec.hasTags) {
    const tags = raw.tags
    if (tags !== undefined && tags !== null) {
      if (!Array.isArray(tags) || tags.some(v => typeof v !== 'string' || !text(v))) {
        errors.push('字段「tags」必须是标签 slug 数组')
      } else {
        data.tags = (tags as string[]).map(text)
      }
    }
  }

  // 正文映射与约束：优先用独立的 body 参数（CLI），否则回退到 data 里的正文字段（API）
  const inlineBody = spec.bodyField && typeof raw[spec.bodyField] === 'string' ? (raw[spec.bodyField] as string) : null
  const bodySource = body !== null && body !== undefined ? body : inlineBody
  const trimmedBody = bodySource?.trim() ?? ''
  if (spec.bodyField) {
    if (spec.bodyField === 'content') {
      // 文章：正文或 externalUrl 至少一个
      if (!trimmedBody && !data.externalUrl) errors.push('文章正文与 externalUrl 至少填一个')
      if (trimmedBody) data.content = bodySource
    } else if (spec.bodyField === 'prompt') {
      if (!trimmedBody) errors.push('缺少提示词正文（front matter 之后的 Markdown 内容）')
      else if (bodySource!.length > PROMPT_BODY_MAX)
        errors.push(`提示词正文超过 ${PROMPT_BODY_MAX} 字符上限（当前 ${bodySource!.length}）`)
      else data.prompt = bodySource
    } else if (trimmedBody) {
      data[spec.bodyField] = bodySource
    }
  } else if (trimmedBody) {
    errors.push('资源导航不支持正文：front matter 之后的 Markdown 内容会被拒绝，请把描述写入 description 字段')
  }

  // slug 格式
  const slug = text(data.slug as string | undefined)
  if (slug && !SLUG_PATTERN.test(slug)) {
    errors.push('slug 只能使用小写英文字母、数字和连字符，例如 ai-learning-notes')
  }

  return { ok: errors.length === 0, errors, data }
}
