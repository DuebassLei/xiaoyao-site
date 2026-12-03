/**
 * 提示词快速导入
 *
 * 用法：
 *   npm run prompts:import                       # 读取 data/imports/prompts.json
 *   npm run prompts:import -- path/to/file.json  # 指定文件
 *
 * 文件格式：顶层可以是数组，也可以是 { "prompts": [...] }。
 * 每条记录的规范：
 *   title        必填，标题
 *   slug         必填，URL 标识，只允许英文小写、数字、连字符；按它新增或更新
 *   prompt       必填，提示词正文（保留换行）
 *   description  选填，简介
 *   model        选填，适用模型数组，取值：general / chatgpt / claude / gemini / deepseek / midjourney / video
 *   tags         选填，标签名称数组（如 ["写作", "效率"]）；不存在时自动创建
 *   status       选填，draft / published，默认 published
 *   sort         选填，排序权重，数字越小越靠前
 *   publishedAt  选填，ISO 时间字符串；发布状态且未填时自动用当前时间
 *   seoTitle     选填
 *   seoDescription 选填
 *   exampleImage 选填，已上传图片的文件名（public/media 下）、media ID，或 http/https 图片链接
 *   exampleImageUrl 选填，图片外链 / CDN 地址（http/https）；填写后优先展示该链接
 *
 * 未在规范内的字段会被忽略并给出提示，方便发现 AI 生成时的笔误。
 */
import 'dotenv/config'
import fs from 'fs/promises'
import path from 'path'

// 与 seed / data:import 一致：development 模式下空库也能自动建表
Object.assign(process.env, { NODE_ENV: 'development' })

const { getPayload } = await import('payload')
const { default: config } = await import('../../src/payload.config')
const payload = await getPayload({ config })

const MODELS = ['general', 'chatgpt', 'claude', 'gemini', 'deepseek', 'midjourney', 'video'] as const
const KNOWN_KEYS = new Set([
  'title',
  'slug',
  'description',
  'prompt',
  'model',
  'tags',
  'status',
  'sort',
  'publishedAt',
  'seoTitle',
  'seoDescription',
  'exampleImage',
  'exampleImageUrl',
])

type Model = (typeof MODELS)[number]
type TagInput = string | { name: string; slug?: string }

type InputPrompt = {
  title?: unknown
  slug?: unknown
  description?: unknown
  prompt?: unknown
  model?: unknown
  tags?: unknown
  status?: unknown
  sort?: unknown
  publishedAt?: unknown
  seoTitle?: unknown
  seoDescription?: unknown
  exampleImage?: unknown
  exampleImageUrl?: unknown
  [key: string]: unknown
}

const stats = { created: 0, updated: 0, skipped: 0 }
const problems: string[] = []

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

// 中文等无法直接转 slug 的名称用稳定哈希兜底，重复导入不会生成新标签
function hashSlug(name: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < name.length; i += 1) {
    hash ^= name.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return `tag-${(hash >>> 0).toString(36)}`
}

function tagSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || hashSlug(name)
}

async function resolveTags(input: unknown, label: string): Promise<number[] | null | undefined> {
  if (input === undefined) return undefined
  if (!Array.isArray(input)) {
    problems.push(`${label}：tags 必须是数组，已跳过该条`)
    return null
  }

  const ids: number[] = []
  for (const raw of input as TagInput[]) {
    const name = asText(typeof raw === 'object' && raw ? raw.name : raw)
    if (!name) {
      problems.push(`${label}：存在空标签，已忽略`)
      continue
    }
    const preferredSlug =
      typeof raw === 'object' && raw && typeof raw.slug === 'string' && raw.slug.trim()
        ? raw.slug.trim()
        : tagSlug(name)

    if (typeof raw === 'object' && raw?.slug && !SLUG_PATTERN.test(preferredSlug)) {
      problems.push(`${label}：标签「${name}」的 slug 不合法（${preferredSlug}），已忽略`)
      continue
    }

    const byName = await payload.find({
      collection: 'tags',
      where: { name: { equals: name } },
      limit: 1,
      overrideAccess: true,
    })
    if (byName.docs[0]) {
      ids.push(byName.docs[0].id)
      continue
    }

    const bySlug = await payload.find({
      collection: 'tags',
      where: { slug: { equals: preferredSlug } },
      limit: 1,
      overrideAccess: true,
    })
    if (bySlug.docs[0]) {
      ids.push(bySlug.docs[0].id)
      continue
    }

    const created = await payload.create({
      collection: 'tags',
      data: { name, slug: preferredSlug },
      overrideAccess: true,
    })
    ids.push(created.id)
  }

  return ids
}

async function resolveExampleImage(input: unknown, label: string): Promise<number | null | undefined> {
  if (input === undefined || input === null || input === '') return undefined

  if (typeof input === 'number') {
    const byId = await payload.find({ collection: 'media', where: { id: { equals: input } }, limit: 1, overrideAccess: true })
    if (byId.docs[0]) return byId.docs[0].id
    problems.push(`${label}：找不到 ID 为 ${input} 的图片，已忽略 exampleImage`)
    return undefined
  }

  const filename = asText(input)
  if (!filename) return undefined

  const byFilename = await payload.find({
    collection: 'media',
    where: { filename: { equals: filename } },
    limit: 1,
    overrideAccess: true,
  })
  if (byFilename.docs[0]) return byFilename.docs[0].id

  problems.push(`${label}：exampleImage 不是合法链接，也未找到同名图片 ${filename}，已忽略`)
  return undefined
}

async function upsertPrompt(item: InputPrompt) {
  const title = asText(item.title)
  const slug = asText(item.slug)
  const prompt = typeof item.prompt === 'string' ? item.prompt.trim() : ''
  const label = slug || title || '未命名记录'

  for (const key of Object.keys(item)) {
    if (!KNOWN_KEYS.has(key)) problems.push(`${label}：忽略未知字段「${key}」`)
  }

  if (!title) {
    problems.push(`${label}：缺少 title，已跳过`)
    stats.skipped += 1
    return
  }
  if (!slug) {
    problems.push(`${label}：缺少 slug，已跳过`)
    stats.skipped += 1
    return
  }
  if (!SLUG_PATTERN.test(slug)) {
    problems.push(`${label}：slug 不合法，只能使用英文小写、数字和连字符，已跳过`)
    stats.skipped += 1
    return
  }
  if (!prompt) {
    problems.push(`${label}：缺少 prompt，已跳过`)
    stats.skipped += 1
    return
  }

  const status =
    item.status === undefined ? undefined : item.status === 'draft' || item.status === 'published' ? item.status : null
  if (status === null) {
    problems.push(`${label}：status 只能是 draft 或 published，已跳过`)
    stats.skipped += 1
    return
  }

  let model: Model[] | undefined
  if (item.model !== undefined) {
    if (!Array.isArray(item.model)) {
      problems.push(`${label}：model 必须是数组，已跳过`)
      stats.skipped += 1
      return
    }
    const invalid = item.model.filter((value) => !MODELS.includes(value as Model))
    if (invalid.length > 0) {
      problems.push(`${label}：model 含不支持的取值 ${invalid.join(', ')}，可用值：${MODELS.join(' / ')}；已跳过`)
      stats.skipped += 1
      return
    }
    model = item.model as Model[]
  }

  let sort: number | undefined
  if (item.sort !== undefined) {
    if (typeof item.sort !== 'number' || Number.isNaN(item.sort)) {
      problems.push(`${label}：sort 必须是数字，已跳过`)
      stats.skipped += 1
      return
    }
    sort = item.sort
  }

  let publishedAt: string | undefined
  if (item.publishedAt !== undefined && item.publishedAt !== null && item.publishedAt !== '') {
    const date = new Date(String(item.publishedAt))
    if (Number.isNaN(date.getTime())) {
      problems.push(`${label}：publishedAt 不是合法时间，已跳过`)
      stats.skipped += 1
      return
    }
    publishedAt = date.toISOString()
  }

  const tags = await resolveTags(item.tags, label)
  if (tags === null) {
    stats.skipped += 1
    return
  }

  // exampleImage 允许直接写图片链接；链接统一存到 exampleImageUrl，展示时优先使用
  let exampleImageInput = item.exampleImage
  let exampleImageUrlInput = item.exampleImageUrl
  if (typeof exampleImageInput === 'string' && isHttpUrl(exampleImageInput.trim())) {
    if (exampleImageUrlInput === undefined) exampleImageUrlInput = exampleImageInput
    exampleImageInput = undefined
  }

  const data: Record<string, unknown> = { title, slug, prompt }
  if (item.description !== undefined) data.description = asText(item.description)
  if (item.seoTitle !== undefined) data.seoTitle = asText(item.seoTitle)
  if (item.seoDescription !== undefined) data.seoDescription = asText(item.seoDescription)
  if (model) data.model = model
  if (sort !== undefined) data.sort = sort
  if (status) data.status = status
  if (tags) data.tags = tags

  if (exampleImageUrlInput !== undefined) {
    if (exampleImageUrlInput === null || asText(exampleImageUrlInput) === '') {
      data.exampleImageUrl = null
    } else {
      const url = asText(exampleImageUrlInput)
      if (isHttpUrl(url)) data.exampleImageUrl = url
      else problems.push(`${label}：exampleImageUrl 不是合法的 http/https 链接，已忽略`)
    }
  }

  const exampleImage = await resolveExampleImage(exampleImageInput, label)
  if (exampleImage !== undefined) data.exampleImage = exampleImage

  const existing = await payload.find({
    collection: 'prompts',
    where: { slug: { equals: slug } },
    limit: 1,
    overrideAccess: true,
  })

  if (publishedAt) data.publishedAt = publishedAt
  else if (status === 'published' && !existing.docs[0]?.publishedAt) data.publishedAt = new Date().toISOString()

  const saved = existing.docs[0]
    ? await payload.update({ collection: 'prompts', id: existing.docs[0].id, data: data as never, overrideAccess: true })
    : await payload.create({ collection: 'prompts', data: data as never, overrideAccess: true })

  if (existing.docs[0]) {
    stats.updated += 1
    console.log(`更新：${saved.title}（${saved.slug}）`)
  } else {
    stats.created += 1
    console.log(`新增：${saved.title}（${saved.slug}）`)
  }
}

async function main() {
  const input = process.argv[2] || 'data/imports/prompts.json'
  const file = path.resolve(process.cwd(), input)

  let raw: string
  try {
    raw = (await fs.readFile(file, 'utf8')).replace(/^\uFEFF/, '')
  } catch {
    console.error(`找不到文件：${input}`)
    console.error('请把 AI 整理好的 JSON 放到 data/imports/prompts.json，或执行：npm run prompts:import -- <路径>')
    process.exit(1)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    console.error(`JSON 解析失败：${(error as Error).message}`)
    process.exit(1)
  }

  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { prompts?: unknown }).prompts)
      ? (parsed as { prompts: unknown[] }).prompts
      : null

  if (!list) {
    console.error('文件格式不对：顶层需要是数组，或 { "prompts": [...] }')
    process.exit(1)
  }

  console.log(`从 ${input} 导入 ${list.length} 条提示词`)

  for (const item of list) {
    if (!item || typeof item !== 'object') {
      problems.push('存在非对象记录，已跳过')
      stats.skipped += 1
      continue
    }
    await upsertPrompt(item as InputPrompt)
  }

  console.log(`\n导入完成：新增 ${stats.created}，更新 ${stats.updated}，跳过 ${stats.skipped}`)
  if (problems.length > 0) {
    console.log(`\n需要留意 ${problems.length} 项：`)
    problems.forEach((item) => console.log(`- ${item}`))
  }
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
