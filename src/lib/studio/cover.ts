// 默认公众号封面：900×383（2.35:1）纯 Canvas 生成。
// 封面文字分三类：主标题、副标题、标签；不含固定站点名/作者文字，也不使用固定图标。
const WIDTH = 900
const HEIGHT = 383
const INK = '#17181c'
const PAPER = '#f7f4ee'
const BLUE = '#1638b8'
const MUTED = '#5b5d66'
const FONT_STACK = '"PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", system-ui, sans-serif'
const SERIF_STACK = '"Songti SC", "Noto Serif SC", "Source Han Serif SC", "SimSun", serif'

export type CoverLayout = 'duo' | 'bold' | 'serif'

export type CoverContent = {
  title: string
  subtitle?: string
  tags?: string
}

export const COVER_LAYOUTS: { value: CoverLayout; label: string }[] = [
  { value: 'duo', label: '蓝黑宋体' },
  { value: 'bold', label: '蓝黑粗体' },
  { value: 'serif', label: '纸张衬线' },
]

/** 按最大宽度折行，返回全部行（不截断） */
function wrapAll(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const chars = Array.from(text)
  const lines: string[] = []
  let line = ''
  for (const char of chars) {
    const next = line + char
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line)
      line = char
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return avoidOrphan(ctx, fixLeadingPunctuation(ctx, lines, maxWidth), maxWidth)
}

const LEADING_FORBIDDEN = new Set([
  '，', '。', '、', '；', '：', '！', '？', '）', '》', '」', '』', '】', '”', '’',
  ',', '.', ';', ':', '!', '?', ')',
])

/** 中文避头点：不让逗号句号等标点出现在行首 */
function fixLeadingPunctuation(ctx: CanvasRenderingContext2D, lines: string[], maxWidth: number): string[] {
  for (let index = 1; index < lines.length; index += 1) {
    const currentChars = Array.from(lines[index])
    const first = currentChars[0]
    if (!first || !LEADING_FORBIDDEN.has(first)) continue

    const prevChars = Array.from(lines[index - 1])
    if (prevChars.length < 2) continue

    const hanging = lines[index - 1] + first
    if (ctx.measureText(hanging).width <= maxWidth + 40) {
      lines[index - 1] = hanging
      lines[index] = currentChars.slice(1).join('')
    } else {
      const moved = prevChars.pop() as string
      lines[index - 1] = prevChars.join('')
      lines[index] = moved + lines[index]
    }
  }
  return lines.filter(Boolean)
}

/** 避免最后一行只剩一个字（孤字），从上一行借一个字过来 */
function avoidOrphan(ctx: CanvasRenderingContext2D, lines: string[], maxWidth: number): string[] {
  if (lines.length < 2) return lines
  const lastChars = Array.from(lines[lines.length - 1])
  if (lastChars.length !== 1) return lines
  const prevChars = Array.from(lines[lines.length - 2])
  if (prevChars.length < 2) return lines
  const moved = prevChars.pop() as string
  const nextLast = moved + lastChars.join('')
  if (ctx.measureText(nextLast).width > maxWidth) return lines
  const copy = [...lines]
  copy[copy.length - 2] = prevChars.join('')
  copy[copy.length - 1] = nextLast
  return copy
}

function truncateLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  maxLines: number,
  maxWidth: number,
): string[] {
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  let last = kept[maxLines - 1]
  while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1)
  kept[maxLines - 1] = `${last}…`
  return kept
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number) {
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius)
    return
  }
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function splitTags(raw?: string): string[] {
  if (!raw) return []
  return raw
    .split(/[,，、·|｜/]+/)
    .map(item => item.trim())
    .filter(Boolean)
    .slice(0, 4)
}

/** 主标题 + 副标题一起选字号，保证整块高度不压到标签区 */
function fitTitleBlock(
  ctx: CanvasRenderingContext2D,
  title: string,
  subtitle: string,
  options: {
    maxWidth: number
    sizes: number[]
    family: string
    weight: number
    lineFactor: number
    subFamily: string
    subWeight: number
    subScale: number
    subMin: number
    subMaxLines: number
    subLineFactor: number
    gap: number
    maxHeight: number
  },
) {
  const {
    maxWidth, sizes, family, weight, lineFactor, subFamily, subWeight,
    subScale, subMin, subMaxLines, subLineFactor, gap, maxHeight,
  } = options

  const build = (size: number) => {
    ctx.font = `${weight} ${size}px ${family}`
    const titleLines = wrapAll(ctx, title, maxWidth)
    const titleLineHeight = Math.round(size * lineFactor)
    let subSize = 0
    let subLines: string[] = []
    let subLineHeight = 0
    if (subtitle) {
      subSize = Math.max(subMin, Math.round(size * subScale))
      ctx.font = `${subWeight} ${subSize}px ${subFamily}`
      subLines = wrapAll(ctx, subtitle, maxWidth)
      subLineHeight = Math.round(subSize * subLineFactor)
    }
    const height = titleLines.length * titleLineHeight + (subLines.length ? gap + subLines.length * subLineHeight : 0)
    return { titleLines, titleLineHeight, subLines, subSize, subLineHeight, height }
  }

  for (const size of sizes) {
    const candidate = build(size)
    if (candidate.titleLines.length > 3) continue
    if (candidate.subLines.length > subMaxLines) continue
    if (candidate.height > maxHeight) continue
    return { size, ...candidate }
  }

  const size = sizes[sizes.length - 1]
  ctx.font = `${weight} ${size}px ${family}`
  const titleLines = truncateLines(ctx, wrapAll(ctx, title, maxWidth), 3, maxWidth)
  const titleLineHeight = Math.round(size * lineFactor)
  const subSize = Math.max(subMin, Math.round(size * subScale))
  ctx.font = `${subWeight} ${subSize}px ${subFamily}`
  const subLines = subtitle ? truncateLines(ctx, wrapAll(ctx, subtitle, maxWidth), subMaxLines, maxWidth) : []
  const subLineHeight = Math.round(subSize * subLineFactor)
  const height = titleLines.length * titleLineHeight + (subLines.length ? gap + subLines.length * subLineHeight : 0)
  return { size, titleLines, titleLineHeight, subLines, subSize, subLineHeight, height }
}

function drawTags(
  ctx: CanvasRenderingContext2D,
  tags: string[],
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  filled: boolean,
) {
  if (!tags.length) return false
  const padding = 12
  const height = size + 14
  let cursor = x
  ctx.textBaseline = 'middle'
  for (const tag of tags) {
    ctx.font = `600 ${size}px ${FONT_STACK}`
    const chipWidth = ctx.measureText(tag).width + padding * 2
    if (cursor > x && cursor + chipWidth > x + maxWidth) break
    roundRectPath(ctx, cursor, y, chipWidth, height, height / 2)
    if (filled) {
      ctx.fillStyle = BLUE
      ctx.fill()
      ctx.fillStyle = '#ffffff'
    } else {
      ctx.strokeStyle = BLUE
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.fillStyle = BLUE
    }
    ctx.fillText(tag, cursor + padding, y + height / 2 + 0.5)
    cursor += chipWidth + 8
  }
  return true
}

function normalize(content: CoverContent | string): CoverContent {
  if (typeof content === 'string') return { title: content }
  return content
}

/** 版型一：米白纸底 + 宋体双色主标题 + 副标题 + 标签，纯文字排版 */
function drawSerifDuo(ctx: CanvasRenderingContext2D, content: CoverContent) {
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  ctx.fillStyle = BLUE
  ctx.fillRect(64, 56, 6, 26)

  const title = (content.title || '未命名草稿').trim() || '未命名草稿'
  const subtitle = (content.subtitle || '').trim()
  const tags = splitTags(content.tags)
  const block = fitTitleBlock(ctx, title, subtitle, {
    maxWidth: 760,
    sizes: [62, 56, 50, 44, 38],
    family: SERIF_STACK,
    weight: 700,
    lineFactor: 1.16,
    subFamily: FONT_STACK,
    subWeight: 500,
    subScale: 0.42,
    subMin: 20,
    subMaxLines: 2,
    subLineFactor: 1.5,
    gap: 16,
    maxHeight: 230,
  })

  const maxBottom = HEIGHT - 92
  let top = (HEIGHT - block.height) / 2 - 8
  if (top + block.height > maxBottom) top = maxBottom - block.height
  if (top < 64) top = 64

  ctx.textBaseline = 'top'
  ctx.font = `700 ${block.size}px ${SERIF_STACK}`
  block.titleLines.forEach((line, index) => {
    const isLast = index === block.titleLines.length - 1
    ctx.fillStyle = block.titleLines.length > 1 && isLast ? BLUE : INK
    ctx.fillText(line, 64, top + index * block.titleLineHeight)
  })

  let cursor = top + block.titleLines.length * block.titleLineHeight
  if (block.subLines.length) {
    cursor += 16
    ctx.font = `500 ${block.subSize}px ${FONT_STACK}`
    ctx.fillStyle = MUTED
    block.subLines.forEach((line, index) => {
      ctx.fillText(line, 64, cursor + index * block.subLineHeight)
    })
  }

  if (!drawTags(ctx, tags, 64, HEIGHT - 64, 760, 18, false)) {
    ctx.fillStyle = BLUE
    ctx.fillRect(64, HEIGHT - 64, 44, 3)
  }
}

/** 版型二：白底 + 蓝色超粗主标题 + 黑色副标题 + 蓝色标签 */
function drawBoldDuo(ctx: CanvasRenderingContext2D, content: CoverContent) {
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  ctx.fillStyle = BLUE
  ctx.fillRect(64, 56, 6, 26)

  const title = (content.title || '未命名草稿').trim() || '未命名草稿'
  const subtitle = (content.subtitle || '').trim()
  const tags = splitTags(content.tags)
  const block = fitTitleBlock(ctx, title, subtitle, {
    maxWidth: 790,
    sizes: [84, 76, 68, 60, 52],
    family: FONT_STACK,
    weight: 800,
    lineFactor: 1.14,
    subFamily: FONT_STACK,
    subWeight: 600,
    subScale: 0.4,
    subMin: 24,
    subMaxLines: 2,
    subLineFactor: 1.4,
    gap: 14,
    maxHeight: 238,
  })

  const maxBottom = HEIGHT - 92
  let top = (HEIGHT - block.height) / 2 - 8
  if (top + block.height > maxBottom) top = maxBottom - block.height
  if (top < 64) top = 64

  ctx.textBaseline = 'top'
  ctx.font = `800 ${block.size}px ${FONT_STACK}`
  ctx.fillStyle = BLUE
  block.titleLines.forEach((line, index) => {
    ctx.fillText(line, 64, top + index * block.titleLineHeight)
  })

  let cursor = top + block.titleLines.length * block.titleLineHeight
  if (block.subLines.length) {
    cursor += 14
    ctx.font = `600 ${block.subSize}px ${FONT_STACK}`
    ctx.fillStyle = INK
    block.subLines.forEach((line, index) => {
      ctx.fillText(line, 64, cursor + index * block.subLineHeight)
    })
  }

  if (!drawTags(ctx, tags, 64, HEIGHT - 64, 790, 18, true)) {
    ctx.fillStyle = BLUE
    ctx.fillRect(64, HEIGHT - 64, 44, 3)
  }
}

/** 版型三：暖白纸面 + 衬线主标题 + 灰色副标题 + 细边框 */
function drawPaperSerif(ctx: CanvasRenderingContext2D, content: CoverContent) {
  ctx.fillStyle = '#faf8f2'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  ctx.strokeStyle = 'rgba(28, 26, 22, 0.16)'
  ctx.lineWidth = 1
  ctx.strokeRect(26.5, 26.5, WIDTH - 53, HEIGHT - 53)

  const title = (content.title || '未命名草稿').trim() || '未命名草稿'
  const subtitle = (content.subtitle || '').trim()
  const tags = splitTags(content.tags)
  const block = fitTitleBlock(ctx, title, subtitle, {
    maxWidth: 680,
    sizes: [56, 50, 44, 38],
    family: SERIF_STACK,
    weight: 600,
    lineFactor: 1.26,
    subFamily: FONT_STACK,
    subWeight: 400,
    subScale: 0.44,
    subMin: 20,
    subMaxLines: 2,
    subLineFactor: 1.55,
    gap: 14,
    maxHeight: 220,
  })

  const maxBottom = HEIGHT - 96
  let top = (HEIGHT - block.height) / 2 - 6
  if (top + block.height > maxBottom) top = maxBottom - block.height
  if (top < 74) top = 74

  ctx.textBaseline = 'top'
  ctx.font = `600 ${block.size}px ${SERIF_STACK}`
  ctx.fillStyle = INK
  block.titleLines.forEach((line, index) => {
    ctx.fillText(line, 76, top + index * block.titleLineHeight)
  })

  let cursor = top + block.titleLines.length * block.titleLineHeight
  if (block.subLines.length) {
    cursor += 14
    ctx.font = `400 ${block.subSize}px ${FONT_STACK}`
    ctx.fillStyle = '#6b6459'
    block.subLines.forEach((line, index) => {
      ctx.fillText(line, 76, cursor + index * block.subLineHeight)
    })
  }

  ctx.fillStyle = BLUE
  ctx.fillRect(76, top - 24, 44, 3)
  if (!drawTags(ctx, tags, 76, HEIGHT - 70, 680, 17, false)) {
    ctx.fillRect(WIDTH - 86, HEIGHT - 74, 10, 10)
  }
}

export function renderDefaultCover(content: CoverContent | string, layout: CoverLayout = 'duo'): string {
  if (typeof document === 'undefined') return ''
  const normalized = normalize(content)
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  if (layout === 'bold') drawBoldDuo(ctx, normalized)
  else if (layout === 'serif') drawPaperSerif(ctx, normalized)
  else drawSerifDuo(ctx, normalized)

  return canvas.toDataURL('image/jpeg', 0.92)
}
