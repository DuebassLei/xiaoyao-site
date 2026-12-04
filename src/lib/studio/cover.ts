// 默认公众号封面：900×383（2.35:1）纯 Canvas 生成，标题自动换行，避免草稿因缺封面失败。
const WIDTH = 900
const HEIGHT = 383
const FONT_STACK = '"PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", system-ui, sans-serif'

function wrapTitle(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const chars = Array.from(text)
  const lines: string[] = []
  let line = ''
  for (let i = 0; i < chars.length; i += 1) {
    const next = line + chars[i]
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line)
      line = chars[i]
      if (lines.length === maxLines) {
        const rest = chars.slice(i + 1).join('')
        let last = line
        const tail = rest ? '…' : ''
        while (last && ctx.measureText(last + tail).width > maxWidth) last = last.slice(0, -1)
        lines[maxLines - 1] = last + tail
        return lines
      }
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

export function renderDefaultCover(rawTitle: string): string {
  if (typeof document === 'undefined') return ''
  const title = (rawTitle || '未命名草稿').trim() || '未命名草稿'
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const gradient = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT)
  gradient.addColorStop(0, '#1d4ed8')
  gradient.addColorStop(0.55, '#2563eb')
  gradient.addColorStop(1, '#1e40af')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  // 右侧装饰：半透明圆环与色块
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
  ctx.beginPath()
  ctx.arc(820, 330, 200, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)'
  ctx.lineWidth = 2
  for (const [x, y, radius] of [
    [806, 96, 118],
    [890, 250, 64],
  ]) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.stroke()
  }

  // 品牌标签
  ctx.font = `600 22px ${FONT_STACK}`
  const brand = '小钥的小站'
  const chipWidth = ctx.measureText(brand).width + 40
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)'
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') ctx.roundRect(64, 52, chipWidth, 44, 22)
  else ctx.rect(64, 52, chipWidth, 44)
  ctx.fill()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)'
  ctx.textBaseline = 'middle'
  ctx.fillText(brand, 84, 75)

  // 黄色强调条
  ctx.fillStyle = '#fbbf24'
  ctx.fillRect(64, 128, 84, 6)

  // 标题（最多 3 行）
  const titleSize = title.length > 26 ? 44 : title.length > 16 ? 50 : 56
  ctx.font = `700 ${titleSize}px ${FONT_STACK}`
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'alphabetic'
  const lineHeight = Math.round(titleSize * 1.32)
  const lines = wrapTitle(ctx, title, 600, 3)
  const startY = 200
  lines.forEach((line, index) => {
    ctx.fillText(line, 64, startY + index * lineHeight)
  })

  // 底部说明
  ctx.font = `500 20px ${FONT_STACK}`
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)'
  ctx.fillText('小钥的小站 · 写作笔记', 64, HEIGHT - 42)

  return canvas.toDataURL('image/jpeg', 0.92)
}
