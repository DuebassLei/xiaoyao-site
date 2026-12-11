/**
 * 后台内容批量导入（admin/editor 会话鉴权）：
 * POST multipart/form-data，字段 files 可多个（.md 内容文件和/或单个 .zip 压缩包）。
 * - zip 内只取 .md 条目，路径穿越条目直接忽略
 * - 每条按 kind 解析 front matter → 白名单校验 → 分类/标签 slug 解析 → 一律以草稿写入
 * - slug 冲突跳过不覆盖，失败逐条给出原因；不影响其它条目继续导入
 */
import { NextResponse } from 'next/server'

import { getPayloadClient } from '@/lib/payload'
import { clientKey, rateLimit } from '@/lib/rate-limit'
import { parseContentFile } from '@/lib/publisher/parse'
import { validateData } from '@/lib/publisher/schema'
import { createEntry, resolveRelations } from '@/lib/publisher/server'
import { extractZip, ZipError } from '@/lib/publisher/zip'

export const runtime = 'nodejs'

const MAX_FILE_BYTES = 20 * 1024 * 1024 // 单文件 20MB
const MAX_ENTRIES = 500 // 单次最多导入 500 条内容，防止误传超大包拖垮 SQLite

type Outcome = { file: string; kind?: string; slug?: string; reason?: string; errors?: string[] }

export async function POST(request: Request) {
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: request.headers })
  if (!user) return NextResponse.json({ error: '请先登录。' }, { status: 401 })
  if (user.role !== 'admin' && user.role !== 'editor') {
    return NextResponse.json({ error: '当前账号没有导入权限。' }, { status: 403 })
  }

  const limit = rateLimit(clientKey(request, user.id), 'admin-content-import', 10, 60_000)
  if (!limit.ok) {
    return NextResponse.json(
      { error: `导入过于频繁，请 ${limit.retryAfterSeconds} 秒后再试。` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    )
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return NextResponse.json({ error: '请求必须是 multipart 表单。' }, { status: 400 })
  }
  const uploads = form.getAll('files').filter((f): f is File => f instanceof File)
  if (uploads.length === 0) {
    return NextResponse.json({ error: '请选择要导入的 .md 或 .zip 文件。' }, { status: 400 })
  }

  // ---- 第一步：收集所有内容条目（zip 解包 + 单文件） ----
  const entries: { file: string; text: string }[] = []
  const failed: Outcome[] = []

  for (const file of uploads) {
    if (file.size > MAX_FILE_BYTES) {
      failed.push({ file: file.name, reason: '文件超过 20MB 上限' })
      continue
    }
    const buf = Buffer.from(await file.arrayBuffer())
    const lower = file.name.toLowerCase()
    try {
      if (lower.endsWith('.zip')) {
        const zipEntries = extractZip(buf)
        if (zipEntries.length === 0) {
          failed.push({ file: file.name, reason: '压缩包内没有 .md 内容文件' })
          continue
        }
        for (const entry of zipEntries) {
          entries.push({ file: `${file.name} → ${entry.name}`, text: entry.data.toString('utf8') })
        }
      } else if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
        entries.push({ file: file.name, text: buf.toString('utf8') })
      } else {
        failed.push({ file: file.name, reason: '只支持 .md 内容文件或 .zip 压缩包' })
      }
    } catch (err) {
      failed.push({
        file: file.name,
        reason: err instanceof ZipError ? err.message : '压缩包解析失败',
      })
    }
  }

  if (entries.length > MAX_ENTRIES) {
    return NextResponse.json(
      { error: `单次最多导入 ${MAX_ENTRIES} 条内容，请分批处理。` },
      { status: 400 },
    )
  }

  // ---- 第二步：逐条解析、校验、写入（冲突跳过，失败不中断） ----
  const created: Outcome[] = []
  const skipped: Outcome[] = []

  for (const entry of entries) {
    const parsed = parseContentFile(entry.text)
    if (!parsed.ok) {
      failed.push({ file: entry.file, reason: '内容文件解析失败', errors: parsed.errors })
      continue
    }
    const validated = validateData(parsed.kind, parsed.data, parsed.body)
    if (!validated.ok) {
      failed.push({ file: entry.file, reason: '字段校验失败', errors: validated.errors })
      continue
    }
    const relations = await resolveRelations(payload, parsed.kind, validated.data, 'draft')
    if (!relations.ok) {
      failed.push({
        file: entry.file,
        reason: relations.error.message,
        errors: relations.error.details,
      })
      continue
    }
    const result = await createEntry(payload, parsed.kind, 'draft', relations.data)
    if (result.ok) {
      created.push({
        file: entry.file,
        kind: parsed.kind,
        slug: result.entry.slug,
      })
    } else if (result.error.code === 'conflict') {
      skipped.push({ file: entry.file, kind: parsed.kind, reason: result.error.message })
    } else {
      failed.push({
        file: entry.file,
        reason: result.error.message,
        errors: result.error.details,
      })
    }
  }

  return NextResponse.json({ ok: true, total: entries.length, created, skipped, failed })
}
