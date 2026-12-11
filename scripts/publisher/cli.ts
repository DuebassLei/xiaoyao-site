/**
 * 内容发布 CLI（可脱离 AI 单独使用）
 *
 * 用法：
 *   npm run publisher -- metadata
 *   npm run publisher -- validate ./content/example.md
 *   npm run publisher -- preview  ./content/example.md
 *   npm run publisher -- check    ./content/example.md
 *   npm run publisher -- create   ./content/example.md              # 创建草稿（交互确认）
 *   npm run publisher -- create   ./content/example.md --publish    # 创建并公开（交互二次确认）
 *   npm run publisher -- create   ./content/dir/                    # 批量创建目录下所有 .md（默认草稿）
 *   npm run publisher -- export   tool                              # 多条导出到 content/export/tool/
 *   npm run publisher -- export   tool some-slug                    # 单条导出
 *   npm run publisher -- export   tool --status draft -o ./backup   # 只导草稿，指定输出目录
 *
 * 令牌来源（不打印、不进命令行参数、不写日志）：
 *   - 环境变量 CONTENT_PUBLISH_TOKEN（.env 也可）
 *   - 或 --token-file <路径>：只包含令牌的受保护文件
 * 目标站点：
 *   - --base-url <URL>，或环境变量 PUBLISHER_BASE_URL / NEXT_PUBLIC_SERVER_URL
 *
 * 命令边界：
 *   validate / preview   仅本地解析校验，不请求生产
 *   check                只读生产校验（分类/标签/枚举），不能保证后续写入成功
 *   create               写入生产；默认草稿；--publish 需人工确认；目录批量时 slug 冲突跳过不覆盖
 *   export               只读导出（含草稿），导出文件可直接 validate/create 再导入
 *
 * 超时处理：create 超时后禁止换新幂等键盲目重试，先 check 或去后台人工核对。
 */
import 'dotenv/config'
import fs from 'fs/promises'
import readline from 'node:readline/promises'
import path from 'path'
import process from 'process'

import { KIND_REGISTRY, KINDS, validateData, type Kind } from '../../src/lib/publisher/schema'
import { parseContentFile } from '../../src/lib/publisher/parse'
import { toContentFile } from '../../src/lib/publisher/serialize'

type Metadata = {
  kinds: { kind: string; label: string; required: string[]; enums: Record<string, string[]> }[]
  categories: { slug: string; name: string }[]
  resourceCategories: { slug: string; name: string; parent: string | number | null }[]
  tags: { slug: string; name: string }[]
}

type ExportEntry = { slug: string; status: string; data: Record<string, unknown>; body: string }

const USAGE = `用法：npm run publisher -- <command> [参数]
命令：
  metadata                      查询生产端分类/标签/枚举
  validate <file>               本地解析与校验（不请求生产）
  preview  <file>               本地解析并展示发布摘要
  check    <file>               本地校验 + 生产端只读核对（分类/标签是否存在）
  create   <file|目录> [--publish] [--token-file <路径>] [--base-url <URL>]
                                单条或目录批量创建（默认草稿；批量时 slug 冲突跳过）
  export   <kind> [slug] [--status draft|published] [-o <输出路径>]
                                导出内容文件（多条到目录、单条到 <slug>.md；含草稿，只读）`

/** 网络超时：调用方决定如何提示（单条/批量），禁止盲目重试 */
class RequestTimeout extends Error {
  constructor() {
    super('请求超时')
  }
}

function fail(message: string, details?: string[]): never {
  console.error(`✗ ${message}`)
  if (details?.length) details.forEach(d => console.error(`  - ${d}`))
  process.exit(1)
}

function resolveBaseUrl(args: Record<string, string>): string {
  const url = args['base-url'] || process.env.PUBLISHER_BASE_URL || process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
  return url.replace(/\/$/, '')
}

async function resolveToken(args: Record<string, string>): Promise<string> {
  if (args['token-file']) {
    try {
      const token = (await fs.readFile(args['token-file'], 'utf8')).trim()
      if (token) return token
    } catch {
      fail(`无法读取令牌文件：${args['token-file']}`)
    }
  }
  const token = process.env.CONTENT_PUBLISH_TOKEN
  if (!token) {
    fail(
      '未找到发布令牌：请设置环境变量 CONTENT_PUBLISH_TOKEN，或使用 --token-file 指向只含令牌的受保护文件',
    )
  }
  return token
}

async function readContentFile(input: string) {
  const file = path.resolve(process.cwd(), input)
  let source: string
  try {
    source = await fs.readFile(file, 'utf8')
  } catch {
    fail(`找不到内容文件：${input}`)
  }
  const parsed = parseContentFile(source)
  if (!parsed.ok) fail('内容文件解析失败', parsed.errors)
  return parsed
}

async function apiFetch<T>(
  method: 'GET' | 'POST',
  url: string,
  token: string,
  payload?: unknown,
  timeoutMs = 30_000,
): Promise<{ status: number; body: T | null; errorBody?: { error?: { code?: string; message?: string; details?: string[] } } }> {
  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(payload ? { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() } : {}),
      },
      body: payload ? JSON.stringify(payload) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (err) {
    const timedOut = (err as Error).name === 'TimeoutError'
    if (timedOut) throw new RequestTimeout()
    fail(`无法连接 ${new URL(url).origin}：${(err as Error).message}`)
  }
  let body: T | null = null
  let errorBody: { error?: { code?: string; message?: string; details?: string[] } } | undefined
  const text = await response.text()
  try {
    body = JSON.parse(text) as T
    if (!response.ok) errorBody = body as { error?: { code?: string; message?: string; details?: string[] } }
  } catch {
    if (!response.ok) errorBody = { error: { message: `响应不是 JSON（HTTP ${response.status}）` } }
  }
  return { status: response.status, body, errorBody }
}

function printApiError(
  prefix: string,
  errorBody?: { error?: { code?: string; message?: string; details?: string[] } },
): never {
  const error = errorBody?.error
  fail(prefix, [error ? `${error.code ?? 'error'}：${error.message ?? ''}` : '未知错误', ...(error?.details ?? [])])
}

async function fetchMetadata(args: Record<string, string>, token: string): Promise<{ baseUrl: string; metadata: Metadata }> {
  const baseUrl = resolveBaseUrl(args)
  try {
    const { status, body, errorBody } = await apiFetch<Metadata>('GET', `${baseUrl}/api/publisher/v1/metadata`, token)
    if (status !== 200 || !body || !body.kinds) printApiError('查询元数据失败', errorBody)
    return { baseUrl, metadata: body }
  } catch (error) {
    if (error instanceof RequestTimeout) fail('查询元数据超时，请稍后重试')
    throw error
  }
}

function summarize(file: string, kind: Kind, data: Record<string, unknown>, body: string, baseUrl: string, status: string) {
  const spec = KIND_REGISTRY[kind]
  const title = String(data[spec.titleField] ?? '')
  const lines = [
    `文件     ${file}`,
    `目标站点 ${baseUrl}`,
    `类型     ${spec.label}（kind: ${kind} → ${spec.collection}）`,
    `标题     ${title}`,
    `slug     ${data.slug}`,
    `状态     ${status === 'published' ? 'published（公开发布）' : 'draft（草稿，前台不可见）'}`,
  ]
  if (data.category) lines.push(`分类     ${data.category}`)
  if (Array.isArray(data.tags) && data.tags.length) lines.push(`标签     ${(data.tags as string[]).join(', ')}`)
  if (data.externalUrl) lines.push(`外链     ${data.externalUrl}`)
  if (data.url && kind !== 'article') lines.push(`链接     ${data.url}`)
  const bodyField = spec.bodyField
  if (bodyField) {
    const text = bodyField === 'content' || bodyField === 'prompt' ? body : String(data[bodyField] ?? '')
    const preview = text.slice(0, 80).replace(/\s+/g, ' ')
    lines.push(`正文     ${bodyField}，${text.length} 字符${preview ? `，预览：${preview}…` : ''}`)
  } else if (body.trim()) {
    lines.push('正文     （资源导航不支持正文）')
  }
  return lines.join('\n')
}

async function confirm(question: string): Promise<boolean> {
  if (!process.stdin.isTTY) return false
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  const answer = (await rl.question(`${question}（y/N）`)).trim().toLowerCase()
  rl.close()
  return answer === 'y' || answer === 'yes'
}

/** 批量导入节流：服务端限流 60/min，按约 1.1s 一条排队 */
const BATCH_INTERVAL_MS = 1100

async function createBatch(
  dirInput: string,
  flags: Set<string>,
  args: Record<string, string>,
): Promise<never> {
  const dir = path.resolve(process.cwd(), dirInput)
  const dirents = await fs.readdir(dir, { withFileTypes: true }).catch(() => null)
  if (!dirents) fail(`无法读取目录：${dirInput}`)
  const files = dirents
    .filter(d => d.isFile() && d.name.endsWith('.md'))
    .map(d => path.join(dir, d.name))
    .sort()
  if (files.length === 0) fail(`目录中没有 .md 内容文件：${dirInput}`)

  const publish = flags.has('--publish')
  const status = publish ? 'published' : 'draft'
  if (publish && !process.stdin.isTTY) {
    fail('非交互环境默认不直接公开发布：批量 --publish 已取消；去掉 --publish 可批量创建草稿。')
  }

  // 先全部本地解析校验，任一失败即中止，避免部分写入后才发现文件有错
  const prepared: { file: string; kind: Kind; data: Record<string, unknown>; body: string }[] = []
  const localErrors: string[] = []
  for (const file of files) {
    const parsed = await readContentFile(file)
    const validation = validateData(parsed.kind, parsed.data, parsed.body)
    if (!validation.ok) localErrors.push(`${path.basename(file)}：${validation.errors.join('；')}`)
    else prepared.push({ file, kind: parsed.kind, data: validation.data, body: parsed.body })
  }
  if (localErrors.length > 0) fail(`${localErrors.length} 个文件本地校验未通过，未写入任何内容`, localErrors)

  const token = await resolveToken(args)
  const baseUrl = resolveBaseUrl(args)

  console.log(`\n将批量创建 ${prepared.length} 条${publish ? '（公开发布！）' : '草稿'}：`)
  for (const item of prepared) {
    const title = String(item.data[KIND_REGISTRY[item.kind].titleField] ?? '')
    console.log(`  [${item.kind}] ${item.data.slug} — ${title}`)
  }

  if (publish) {
    console.log('\n⚠ 批量公开发布：确认后这些内容会立即对站点访客可见。')
    const confirmed = await confirm(`确认公开发布这 ${prepared.length} 条？`)
    if (!confirmed) {
      console.log('已取消，未写入。')
      process.exit(1)
    }
  } else if (process.stdin.isTTY) {
    const confirmed = await confirm(`确认创建这 ${prepared.length} 条草稿？`)
    if (!confirmed) {
      console.log('已取消，未写入。')
      process.exit(1)
    }
  }

  const created: string[] = []
  const skipped: string[] = []
  const failed: string[] = []

  for (let i = 0; i < prepared.length; i += 1) {
    const item = prepared[i]
    const slug = String(item.data.slug)
    const payload = { kind: item.kind, status, data: item.data }
    try {
      const { status: httpStatus, body, errorBody } = await apiFetch<{
        ok: boolean
        entry?: { slug: string; status: string; url: string | null }
      }>('POST', `${baseUrl}/api/publisher/v1/entries`, token, payload, 60_000)

      if (httpStatus === 201 && body?.ok) {
        created.push(slug)
        console.log(`  ✓ ${slug}（${body.entry?.status ?? status}）${body.entry?.url ? `→ ${body.entry.url}` : ''}`)
      } else if (httpStatus === 409) {
        skipped.push(`${slug}：${errorBody?.error?.message ?? 'slug 已存在'}`)
        console.log(`  ↷ ${slug}（已存在，跳过不覆盖）`)
      } else {
        failed.push(`${path.basename(item.file)}（${slug}）：${errorBody?.error?.message ?? `HTTP ${httpStatus}`}`)
        console.log(`  ✗ ${slug}`)
      }
    } catch (error) {
      if (error instanceof RequestTimeout) {
        console.error(`\n✗ 批量导入超时中断：已创建 ${created.length}，跳过 ${skipped.length}，失败 ${failed.length}。`)
        console.error('  当前条目及剩余条目未确认写入；不要盲目重跑整批，先 check 或到后台核对，再单独 create 剩余文件。')
        process.exit(1)
      }
      throw error
    }
    if (i < prepared.length - 1) await new Promise(resolve => setTimeout(resolve, BATCH_INTERVAL_MS))
  }

  console.log(`\n批量导入完成：创建 ${created.length}，跳过 ${skipped.length}，失败 ${failed.length}`)
  if (skipped.length > 0) {
    console.log('\n跳过明细：')
    skipped.forEach(s => console.log(`  - ${s}`))
  }
  if (failed.length > 0) {
    console.log('\n失败明细：')
    failed.forEach(s => console.log(`  - ${s}`))
    process.exit(1)
  }
  process.exit(0)
}

async function main() {
  const argv = process.argv.slice(2)
  const command = argv[0]
  const args: Record<string, string> = {}
  const flags = new Set<string>()
  const positional: string[] = []
  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--publish' || arg === '--yes') flags.add(arg)
    else if (arg === '--token-file' || arg === '--base-url' || arg === '--output' || arg === '--status')
      args[arg.slice(2)] = argv[(i += 1)] ?? ''
    else if (arg === '-o') args.output = argv[(i += 1)] ?? ''
    else positional.push(arg)
  }

  if (!command || command === 'help' || command === '--help') {
    console.log(USAGE)
    process.exit(command ? 0 : 1)
  }

  if (command === 'metadata') {
    const token = await resolveToken(args)
    const { baseUrl, metadata } = await fetchMetadata(args, token)
    console.log(`站点：${baseUrl}\n`)
    console.log('支持的类型：')
    for (const kind of metadata.kinds) {
      console.log(`  ${kind.kind.padEnd(9)} 必填：${kind.required.join('、')}`)
      for (const [field, options] of Object.entries(kind.enums)) {
        console.log(`            ${field}: ${options?.join(' / ')}`)
      }
    }
    console.log(`\n工具分类（categories）：${metadata.categories.map(c => `${c.slug}（${c.name}）`).join('、') || '（无）'}`)
    console.log(`资源分类（resource-categories）：`)
    for (const c of metadata.resourceCategories) {
      console.log(`  ${c.slug}（${c.name}）${c.parent ? ` ← 父级 ${c.parent}` : ' ← 一级'}`)
    }
    console.log(`\n标签（tags）：${metadata.tags.map(t => t.slug).join('、') || '（无）'}`)
    process.exit(0)
  }

  if (command === 'export') {
    const kindArg = positional[0] as Kind | undefined
    if (!kindArg || !KINDS.includes(kindArg)) {
      fail(`export 需要有效的类型参数（${KINDS.join(' / ')}），可选第二个参数为 slug\n\n${USAGE}`)
    }
    const slugArg = positional[1]
    const statusFilter = args.status
    if (statusFilter && statusFilter !== 'draft' && statusFilter !== 'published') {
      fail('--status 只支持 draft / published')
    }

    const token = await resolveToken(args)
    const baseUrl = resolveBaseUrl(args)
    const outputDir = path.resolve(process.cwd(), args.output || `content/export/${kindArg}`)

    // 单条导出
    if (slugArg) {
      try {
        const { status: httpStatus, body, errorBody } = await apiFetch<ExportEntry & { ok: boolean }>(
          'GET',
          `${baseUrl}/api/publisher/v1/entries/${kindArg}/${encodeURIComponent(slugArg)}`,
          token,
        )
        if (httpStatus === 404) printApiError(`未找到 ${kindArg} 类型下 slug 为「${slugArg}」的内容`, errorBody)
        if (httpStatus !== 200 || !body?.ok) printApiError('导出失败', errorBody)
        await fs.mkdir(outputDir, { recursive: true })
        const outPath = path.join(outputDir, `${body.slug}.md`)
        await fs.writeFile(outPath, toContentFile(kindArg, body.data, body.body), 'utf8')
        console.log(`✓ 已导出：${kindArg}/${body.slug}（${body.status}）→ ${path.relative(process.cwd(), outPath)}`)
        process.exit(0)
      } catch (error) {
        if (error instanceof RequestTimeout) fail('导出超时，请稍后重试')
        throw error
      }
    }

    // 多条分页导出（按 slug 排序，输出 <slug>.md）
    await fs.mkdir(outputDir, { recursive: true })
    let page = 1
    let totalPages = 1
    let exported = 0
    const statusLabel = statusFilter ? `（仅 ${statusFilter}）` : '（含草稿）'
    console.log(`导出 ${kindArg}${statusLabel} → ${path.relative(process.cwd(), outputDir)}`)
    do {
      const query = new URLSearchParams({ page: String(page) })
      if (statusFilter) query.set('status', statusFilter)
      try {
        const { status: httpStatus, body, errorBody } = await apiFetch<{
          ok: boolean
          page?: number
          totalPages?: number
          entries?: ExportEntry[]
        }>('GET', `${baseUrl}/api/publisher/v1/entries/${kindArg}?${query}`, token)
        if (httpStatus !== 200 || !body?.ok || !Array.isArray(body.entries)) printApiError('导出失败', errorBody)
        totalPages = body.totalPages ?? 1
        for (const entry of body.entries) {
          const outPath = path.join(outputDir, `${entry.slug}.md`)
          await fs.writeFile(outPath, toContentFile(kindArg, entry.data, entry.body), 'utf8')
          exported += 1
          console.log(`  ${entry.slug}（${entry.status}）`)
        }
      } catch (error) {
        if (error instanceof RequestTimeout)
          fail(`导出超时（已完成 ${exported} 条，第 ${page} 页中断）：请稍后重跑，已导出文件不会被破坏`)
        throw error
      }
      page += 1
    } while (page <= totalPages)

    console.log(`\n✓ 已导出 ${exported} 条到 ${path.relative(process.cwd(), outputDir)}`)
    process.exit(0)
  }

  const file = positional[0]
  if (!file) fail(`缺少内容文件参数\n\n${USAGE}`)

  if (command === 'validate' || command === 'preview') {
    const parsed = await readContentFile(file)
    const validation = validateData(parsed.kind, parsed.data, parsed.body)
    if (!validation.ok) fail('本地校验未通过', validation.errors)
    if (command === 'validate') {
      console.log(`✓ 解析与校验通过：${KIND_REGISTRY[parsed.kind].label}（${file}）`)
      process.exit(0)
    }
    console.log(summarize(file, parsed.kind, validation.data, parsed.body, resolveBaseUrl(args), String(validation.data.status ?? 'draft')))
    console.log('\n（preview 仅本地展示，不请求生产，也不代表生产端校验会通过）')
    process.exit(0)
  }

  if (command === 'check' || command === 'create') {
    // create 目标是目录 → 批量导入
    if (command === 'create') {
      const stat = await fs.stat(path.resolve(process.cwd(), file)).catch(() => null)
      if (stat?.isDirectory()) await createBatch(file, flags, args)
    }

    const parsed = await readContentFile(file)
    const validation = validateData(parsed.kind, parsed.data, parsed.body)
    if (!validation.ok) fail('本地校验未通过', validation.errors)

    const token = await resolveToken(args)
    const { baseUrl, metadata } = await fetchMetadata(args, token)
    const problems: string[] = []

    // 枚举核对
    for (const [field, value] of Object.entries(validation.data)) {
      const spec = KIND_REGISTRY[parsed.kind]
      const fieldSpec = spec.fields.find(f => f.name === field)
      if (fieldSpec?.kind === 'enum' && fieldSpec.options && !fieldSpec.options.includes(String(value))) {
        problems.push(`${field}=${value} 不在允许范围：${fieldSpec.options.join(' / ')}`)
      }
      if (fieldSpec?.kind === 'enumArray' && fieldSpec.options) {
        for (const v of value as string[]) {
          if (!fieldSpec.options.includes(v)) problems.push(`${field} 含不支持的值 ${v}`)
        }
      }
    }

    // 分类/标签存在性核对（只读，不保证写入成功）
    const kindMeta = metadata.kinds.find(k => k.kind === parsed.kind)
    if (!kindMeta) problems.push(`生产端不支持类型 ${parsed.kind}`)
    if (typeof validation.data.category === 'string') {
      const pool = parsed.kind === 'tool' ? metadata.categories : metadata.resourceCategories
      if (!pool.some(c => c.slug === validation.data.category)) {
        problems.push(`分类「${validation.data.category}」在生产端不存在（${parsed.kind === 'tool' ? 'categories' : 'resource-categories'}）`)
      }
    }
    if (Array.isArray(validation.data.tags)) {
      for (const tag of validation.data.tags as string[]) {
        if (!metadata.tags.some(t => t.slug === tag)) problems.push(`标签「${tag}」在生产端不存在`)
      }
    }

    if (problems.length > 0) fail('生产端核对未通过（check 为只读，未写入任何内容）', problems)
    console.log('✓ 本地校验与生产端核对均通过（check 为只读，不能保证后续写入一定成功）')

    if (command === 'check') process.exit(0)

    // ---- create ----
    const publish = flags.has('--publish')
    const status = publish ? 'published' : 'draft'
    console.log('\n即将执行以下写入：')
    console.log(summarize(file, parsed.kind, validation.data, parsed.body, baseUrl, status))

    if (publish) {
      console.log('\n⚠ 这是公开发布操作：确认后内容会立即对站点访客可见。')
      const confirmed = await confirm('确认公开发布？')
      if (!confirmed) {
        console.log(process.stdin.isTTY ? '已取消，未写入。' : '非交互环境默认不直接公开发布：已取消。草稿可用无 --publish 的 create 创建。')
        process.exit(1)
      }
    } else if (process.stdin.isTTY) {
      const confirmed = await confirm('确认创建草稿？')
      if (!confirmed) {
        console.log('已取消，未写入。')
        process.exit(1)
      }
    }

    const idempotencyKey = crypto.randomUUID()
    const payload = {
      kind: parsed.kind,
      status,
      data: validation.data,
    }
    let httpStatus: number
    let body: { ok: boolean; entry?: { id: number; kind: string; slug: string; status: string; url: string | null } } | null
    let errorBody: { error?: { code?: string; message?: string; details?: string[] } } | undefined
    try {
      const result = await apiFetch<typeof body>('POST', `${baseUrl}/api/publisher/v1/entries`, token, payload, 60_000)
      httpStatus = result.status
      body = result.body
      errorBody = result.errorBody
    } catch (error) {
      if (error instanceof RequestTimeout) {
        fail('请求超时：不要换新幂等键盲目重试，请先运行 check 或到后台人工核对是否已写入。')
      }
      throw error
    }

    if (httpStatus === 409) {
      printApiError('写入冲突：slug 已存在或幂等键复用，未覆盖任何内容（如需核实请到后台查看）', errorBody)
    }
    if (httpStatus !== 201 || !body?.ok || !body.entry) {
      printApiError('写入失败（网络错误后请勿盲目重试，先核对是否已部分写入）', errorBody)
    }

    console.log(`\n✓ 创建成功（幂等键 ${idempotencyKey}）`)
    console.log(`  ID     ${body.entry.id}`)
    console.log(`  类型   ${body.entry.kind}`)
    console.log(`  slug   ${body.entry.slug}`)
    console.log(`  状态   ${body.entry.status}`)
    console.log(`  地址   ${body.entry.url ?? '草稿暂无公开地址，发布后可在后台获取'}`)
    process.exit(0)
  }

  fail(`未知命令「${command}」\n\n${USAGE}`)
}

main().catch((error: Error) => {
  console.error(`✗ 未预期的错误：${error.message}`)
  process.exit(1)
})
