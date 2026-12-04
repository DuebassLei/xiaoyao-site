// SVG 动画卡的校验、序列化与解析（从 dsh-wechat-studio src/svg-cards.js 提取的浏览器端纯函数子集）。
// AI 生成、store 读写等 Node 耦合部分未迁移；哈希改为 FNV-1a，仅用于本地变更检测。

export const SVG_CARD_KINDS = ['svg-concept', 'svg-steps', 'svg-breakdown', 'svg-compare', 'svg-table', 'svg-bars', 'svg-timeline', 'svg-phone']
export const SVG_CARD_KIND_LABELS = {
  'svg-concept': '概念卡', 'svg-steps': '步骤卡', 'svg-breakdown': '拆解卡', 'svg-compare': '对比卡',
  'svg-table': '表格卡', 'svg-bars': '柱状图', 'svg-timeline': '时间线', 'svg-phone': '手机演示',
}
const DEFAULT_TITLES = {
  'svg-concept': '一张图看懂', 'svg-steps': '照着做', 'svg-breakdown': '拆开看', 'svg-compare': '对比',
  'svg-table': '一张表看懂', 'svg-bars': '数据对比', 'svg-timeline': '时间线', 'svg-phone': '演示',
}
const KINDS = new Set(SVG_CARD_KINDS)
const fail = message => Object.assign(new Error(message), { status: 400 })
const rows = line => line.replace(/^\||\|$/g, '').split('|').map(cell => cell.trim())
const quote = line => line.startsWith('>')
const withoutQuote = lines => lines.filter(line => !quote(line))

function cleanText(value, label, limit) {
  if (typeof value !== 'string') throw fail(`${label}必须是文本。`)
  const text = value.trim()
  if (!text || text.length > limit || /[\r\n]|[<>\u0000-\u001f]/.test(text)) throw fail(`${label}为空、超长或包含不允许的字符。`)
  return text
}

function cleanLines(value) {
  if (!Array.isArray(value) || value.length > 10) throw fail('卡片条目必须是最多 10 行的文本数组。')
  if (value.some(line => typeof line !== 'string')) throw fail('卡片条目必须全部是字符串，不能使用对象或数字。')
  const lines = value.map(line => line.trim()).filter(Boolean).map(line => {
    if (line.length > 180 || /[\r\n]|```|~~~|<|[\u0000-\u001f]/.test(line) || (line.includes('>') && !quote(line))) {
      throw fail('卡片条目包含围栏、HTML、换行或其他不允许的字符。')
    }
    return line
  })
  if (!lines.length) throw fail('卡片至少需要一个条目。')
  return lines
}

function checkRows(lines, { min, max, cols, labelLength = false }) {
  if (lines.length < min || lines.length > max) throw fail(`这一类卡片需要 ${min}–${max} 行内容。`)
  for (const line of lines) {
    const cells = rows(line)
    if (typeof cols === 'number' ? cells.length !== cols : cells.length < 2) throw fail('请按技能格式使用 | 分隔每个字段。')
    if (cells.some((cell, index) => !cell && !(cols === 'bars' && index === 2))) throw fail('卡片字段不能为空。')
    if (labelLength && cells[0].length > 12) throw fail('标签和步骤标题控制在 12 字以内。')
  }
}

function parseNumeric(value) {
  const match = /^(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(%)?$/.exec(String(value).trim().replace(/\s+/g, ''))
  if (!match) return null
  const number = Number(`${match[1].replace(/,/g, '')}${match[2] ?? ''}`)
  return Number.isFinite(number) ? { value: number, percent: Boolean(match[3]) } : null
}

function numericTokens(text) {
  return (String(text ?? '').match(/\d[\d,]*(?:\.\d+)?%?/g) ?? []).map(parseNumeric).filter(Boolean)
}

function sameNumeric(left, right) {
  return left.value === right.value && left.percent === right.percent
}

function checkBars(lines, sourceText) {
  checkRows(lines, { min: 1, max: 6, cols: 'bars' })
  const sourceNumbers = sourceText == null ? null : numericTokens(sourceText)
  for (const line of lines) {
    const cells = rows(line)
    const value = parseNumeric(cells[1])
    if (cells.length > 3 || !value) throw fail('柱状图第二列必须是非负数值，第三列显示文字可选。')
    if (sourceNumbers && !sourceNumbers.some(number => sameNumeric(number, value))) {
      throw fail('柱状图必须使用目标段落中已经出现的完整数值；千分位可带逗号，百分比需保留 %。')
    }
    const displayNumbers = cells[2] ? numericTokens(cells[2]) : []
    if (displayNumbers.length > 1 || (displayNumbers.length === 1 && !sameNumeric(displayNumbers[0], value))) {
      throw fail('柱状图第三列若包含数值，必须与第二列的柱长数值一致。')
    }
  }
}

function checkTable(lines) {
  if (lines.length < 3 || lines.length > 9) throw fail('表格需要表头、分隔行和 1–7 行数据。')
  const width = rows(lines[0]).length
  if (width < 2 || rows(lines[0]).some(cell => !cell)) throw fail('表格表头至少需要两列。')
  if (!/^\|?[\s:|-]+\|?$/.test(lines[1]) || !lines[1].includes('-')) throw fail('表格第二行必须是 Markdown 分隔行。')
  for (const line of lines.slice(1)) {
    const cells = rows(line)
    if (cells.length !== width || (line !== lines[1] && cells.some(cell => !cell))) throw fail('表格每行的列数必须一致。')
  }
}

export function normalizeSvgCard(input, { sourceText = null } = {}) {
  if (!KINDS.has(input?.kind)) throw fail('请选择有效的动画卡类型。')
  const kind = input.kind
  const title = cleanText(input.title, '卡片标题', 40)
  if (/[`|]/.test(title)) throw fail('卡片标题不能包含反引号或分隔符。')
  const lines = cleanLines(input.lines)
  const content = withoutQuote(lines)
  if (kind === 'svg-concept') {
    const highlights = lines.filter(line => line.startsWith('!'))
    const core = content.filter(line => !line.startsWith('!'))
    if (core.length !== 3 || rows(core[1]).length < 2 || rows(core[2]).length < 2 || core[0].includes('|')) {
      throw fail('概念卡需要一句说明和两行旧／新概念节点。')
    }
    if (highlights.length > 1 || (highlights.length === 1 && lines.indexOf(highlights[0]) !== 3)) {
      throw fail('概念卡的重点行应放在三行主内容之后、金句之前。')
    }
  } else if (kind === 'svg-steps') checkRows(content, { min: 3, max: 5, cols: 2, labelLength: true })
  else if (kind === 'svg-breakdown') checkRows(content, { min: 1, max: 5, cols: 2, labelLength: true })
  else if (kind === 'svg-compare') checkRows(content, { min: 2, max: 6, cols: 2 })
  else if (kind === 'svg-table') checkTable(content)
  else if (kind === 'svg-bars') checkBars(content, sourceText)
  else if (kind === 'svg-timeline') checkRows(content, { min: 1, max: 6, cols: 2 })
  else if (kind === 'svg-phone') {
    if (lines.length < 4 || lines.length > 6 || !/^按.+演示/.test(lines[0])) throw fail('手机卡第一行必须标明按什么演示，并包含 3–5 幕。')
    checkRows(lines.slice(1), { min: 3, max: 5, cols: 3 })
  }
  const quotes = lines.filter(quote)
  if (quote(lines[0]) || quotes.length > 1 || (quotes.length === 1 && lines.at(-1) !== quotes[0])) throw fail('卡片金句只能有一行，且必须放在最后。')
  if (kind === 'svg-phone' && lines.some(quote)) throw fail('手机演示卡不支持底部金句。')
  return { kind, title, lines }
}

export function serializeSvgCard(card) {
  return `\`\`\`${card.kind} ${card.title}\n${card.lines.join('\n')}\n\`\`\``
}

export function parseSvgCardBlock(text) {
  const match = /^```(svg-[a-z]+)(?:[ \t]+([^\n]+))?\n([\s\S]*?)\n```$/.exec(String(text ?? '').trim())
  if (!match || !KINDS.has(match[1])) throw fail('这段不是有效的动画卡片。')
  return normalizeSvgCard({ kind: match[1], title: match[2] ?? DEFAULT_TITLES[match[1]], lines: match[3].split('\n') })
}

export function svgCardSourceHash(text) {
  // FNV-1a 32 位，仅用于检测文本是否变化，不用于安全场景
  const source = String(text ?? '')
  let hash = 0x811c9dc5
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function svgCardDefaultTitle(kind) {
  return DEFAULT_TITLES[kind] ?? ''
}
