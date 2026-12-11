/**
 * 内容文件渲染：结构化数据 → Markdown + YAML front matter 文本
 *
 * 与 parse.ts 互为逆操作：导出的文件直接可被 validate/create 重新导入。
 * 只输出 schema 白名单字段（tags 最后），图片等上传字段在导出侧已剔除。
 */
import { KIND_REGISTRY, type Kind } from './schema'

function formatScalar(value: unknown): string {
  const s = String(value)
  // 简单安全字符直接裸输出，其余（中文、空格、标点）加双引号
  return /^[A-Za-z0-9_-]+$/.test(s) ? s : `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
}

function formatValue(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(formatScalar).join(', ')}]`
  return formatScalar(value)
}

export function toContentFile(
  kind: Kind,
  data: Record<string, unknown>,
  body: string | null | undefined,
): string {
  const spec = KIND_REGISTRY[kind]
  const lines: string[] = ['---', `kind: ${kind}`]

  for (const field of spec.fields) {
    const value = data[field.name]
    if (value === undefined || value === null || value === '') continue
    lines.push(`${field.name}: ${formatValue(value)}`)
  }
  const tags = data.tags
  if (Array.isArray(tags) && tags.length > 0) {
    lines.push(`tags: ${formatValue(tags)}`)
  }
  lines.push('---')

  const trimmed = (body ?? '').trim()
  if (spec.bodyField && trimmed) {
    lines.push('', trimmed)
  }
  return lines.join('\n') + '\n'
}
