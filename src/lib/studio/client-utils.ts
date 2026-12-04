// 客户端工具：图片压缩（本地 base64 模式用）、草稿 ↔ 排版参数映射。
import type { RenderOptions } from './engine'
import type { StudioPrefs } from './db'

export const MAX_IMAGE_DIM = 1280
export const JPEG_QUALITY = 0.85

// 本地图片占位符：Markdown 里只写 `img:短ID`，base64 存在草稿 images 映射中
export const IMG_PLACEHOLDER_RE = /img:([A-Za-z0-9_-]+)/g

export function newImageId(): string {
  return `i_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

/** 把 Markdown 里的 img: 占位符解析回真实地址（dataURL 或图床 URL），解析不到的原样保留。 */
export function resolveImagePlaceholders(markdown: string, images?: Record<string, string> | null): string {
  if (!images || Object.keys(images).length === 0) return markdown
  return markdown.replace(IMG_PLACEHOLDER_RE, (raw, id: string) => images[id] ?? raw)
}

/** 清理未被 Markdown 引用的内嵌图片，避免草稿体积无限增长。 */
export function pruneImageMap(markdown: string, images?: Record<string, string> | null): Record<string, string> | undefined {
  if (!images) return undefined
  const used = new Set<string>()
  for (const match of markdown.matchAll(IMG_PLACEHOLDER_RE)) used.add(match[1])
  const next = Object.fromEntries(Object.entries(images).filter(([id]) => used.has(id)))
  return Object.keys(next).length ? next : undefined
}

/** dataURL → File（上传云端前转换用）。 */
export async function dataUrlToFile(dataUrl: string, name = 'image'): Promise<File> {
  const res = await fetch(dataUrl)
  const blob = await res.blob()
  return new File([blob], name, { type: blob.type || 'image/png' })
}

/** 压缩图片并转为 DataURL（最长边 ≤ MAX_IMAGE_DIM，透明通道保留 PNG）。 */
export async function compressImageToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('画布不可用，无法压缩图片。')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const hasAlpha = file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/gif'
  return canvas.toDataURL(hasAlpha ? 'image/png' : 'image/jpeg', JPEG_QUALITY)
}

/** 把草稿排版偏好映射为引擎 RenderOptions。 */
export function prefsToRenderOptions(prefs: StudioPrefs, name = 'article.md'): RenderOptions {
  return {
    style: prefs.style,
    theme: prefs.customColor ? 'custom' : prefs.theme,
    color: prefs.customColor || undefined,
    banner: prefs.bannerSpec ?? undefined,
    followCard: prefs.followCard,
    endMark: prefs.endMark,
    imageFrame: prefs.imageFrame,
    brand: { author: prefs.brandAuthor || undefined, slogan: prefs.brandSlogan || undefined },
    name,
  }
}
