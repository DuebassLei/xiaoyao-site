/**
 * 内容文件解析：Markdown + YAML Front Matter（受支持的子集）
 *
 * 不引入 YAML 依赖，只支持发布约定需要的语法：
 *   - `key: value`（裸值 / "引号" / '引号' / [行内数组]）
 *   - 块数组：
 *       tags:
 *         - ai
 *         - learning
 *   - `#` 注释与值后注释
 *   - 空行与 `\r\n`
 *
 * 超出子集的语法（嵌套对象、多行块 | 等）一律报错，避免静默解析错误。
 */
import { KINDS, type Kind } from './schema'

export type ParseResult =
  | { ok: true; kind: Kind; data: Record<string, unknown>; body: string }
  | { ok: false; errors: string[] }

const KIND_SET = new Set<string>(KINDS)

function stripInlineComment(line: string): string {
  // 只在「空格+#」处截断，避免误伤 URL 里的 #fragment 和 emoji 描述
  const idx = line.indexOf(' #')
  return idx === -1 ? line : line.slice(0, idx).trimEnd()
}

function parseScalar(raw: string): unknown {
  const value = raw.trim()
  if (value === '') return null
  if (value === 'null' || value === '~') return null
  if (
    (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
    (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
  ) {
    return value.slice(1, -1)
  }
  if (value.startsWith('[') && value.endsWith(']')) {
    const inner = value.slice(1, -1).trim()
    if (inner === '') return []
    return inner.split(',').map(item => {
      const v = item.trim()
      if (
        (v.startsWith('"') && v.endsWith('"')) ||
        (v.startsWith("'") && v.endsWith("'"))
      ) {
        return v.slice(1, -1)
      }
      return v
    })
  }
  // 裸值：原样保留为字符串（year、tagline 等），数字语义由校验层决定
  return value
}

export function parseContentFile(source: string): ParseResult {
  const errors: string[] = []
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')

  const lines = normalized.split('\n')
  let cursor = 0
  while (cursor < lines.length && lines[cursor].trim() === '') cursor += 1

  if (cursor >= lines.length || lines[cursor].trim() !== '---') {
    return {
      ok: false,
      errors: ['文件必须以 --- 开头的 YAML front matter 起始（第一行是 ---）'],
    }
  }
  cursor += 1

  const frontMatterLines: string[] = []
  while (cursor < lines.length && lines[cursor].trim() !== '---') {
    frontMatterLines.push(lines[cursor])
    cursor += 1
  }
  if (cursor >= lines.length) {
    return { ok: false, errors: ['front matter 未闭合：缺少第二个 ---'] }
  }
  cursor += 1

  const body = lines.slice(cursor).join('\n').replace(/^\n+/, '').replace(/\s+$/, '')

  // ---- 解析 front matter ----
  const data: Record<string, unknown> = {}
  let currentListKey: string | null = null

  for (const rawLine of frontMatterLines) {
    const line = stripInlineComment(rawLine)
    if (line.trim() === '' ) {
      currentListKey = null
      continue
    }

    // 块数组项
    if (/^\s+-\s/.test(line) || line.trim() === '-') {
      if (!currentListKey) {
        errors.push(`无法解析行「${rawLine.trim()}」：块数组项必须紧跟在 tags:/model: 等键的下面`)
        continue
      }
      const existing = data[currentListKey]
      const item = parseScalar(line.trim().slice(1).trim())
      if (!Array.isArray(existing)) {
        errors.push(`键「${currentListKey}」混用了标量和块数组`)
        continue
      }
      if (item !== null) existing.push(item)
      continue
    }

    const match = /^([A-Za-z][A-Za-z0-9_]*):\s*(.*)$/.exec(line)
    if (!match) {
      errors.push(`无法解析行「${rawLine.trim()}」：只支持 key: value 或 - 数组项`)
      continue
    }
    const key = match[1]
    const valuePart = match[2]
    if (valuePart === '') {
      data[key] = []
      currentListKey = key
    } else {
      data[key] = parseScalar(valuePart)
      currentListKey = null
    }
  }

  const kind = typeof data.kind === 'string' ? data.kind.trim() : ''
  if (!KIND_SET.has(kind)) {
    errors.push(`front matter 缺少有效的 kind 字段，支持：${KINDS.join(' / ')}`)
    return { ok: false, errors }
  }
  delete data.kind

  if (errors.length > 0) return { ok: false, errors }
  return { ok: true, kind: kind as Kind, data, body }
}
