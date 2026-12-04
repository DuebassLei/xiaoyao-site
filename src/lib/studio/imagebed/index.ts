// 图床上传适配器：服务端专用。登录用户在创作工作台上传图片时，按创作设置里的 provider 分发。
// Cloudinary 部分移植自 dsh-wechat-studio src/cloudinary.js 的签名上传，并补充 SM.MS 与本地 Media 两种通道。
import type { Payload } from 'payload'
import { createHash } from 'node:crypto'

export type ImageBedFile = {
  buffer: Buffer
  mimetype: string
  name: string
  size: number
}

export type ImageBedConfig = {
  provider: string
  cloudinaryCloudName?: string | null
  cloudinaryApiKey?: string | null
  cloudinaryApiSecret?: string | null
  smmsToken?: string | null
}

export type ImageBedContext = { payload: Payload }

export type ImageBedAdapter = {
  id: string
  /** 上传成功返回可访问的图片 URL（本地为 /media/... 相对路径）。 */
  upload: (file: ImageBedFile, config: ImageBedConfig, alt: string, ctx: ImageBedContext) => Promise<{ url: string; mediaId?: number | string }>
}

export const MAX_UPLOAD_SIZE = 10 * 1024 * 1024

const fail = (message: string, status = 502) => Object.assign(new Error(message), { status })

/** 按文件头魔数识别图片格式（PNG / JPEG / GIF / WebP），不信任扩展名或 MIME。 */
export function detectImageFormat(buffer: Buffer): { ext: 'png' | 'jpg' | 'gif' | 'webp'; mimeType: string } | null {
  if (buffer.length >= 8 && buffer.toString('hex', 0, 8) === '89504e470d0a1a0a') return { ext: 'png', mimeType: 'image/png' }
  if (buffer.length >= 3 && buffer.toString('hex', 0, 3) === 'ffd8ff') return { ext: 'jpg', mimeType: 'image/jpeg' }
  if (buffer.length >= 6 && ['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6))) return { ext: 'gif', mimeType: 'image/gif' }
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return { ext: 'webp', mimeType: 'image/webp' }
  return null
}

/** 本地媒体库：写入 Payload Media 集合（静态目录 public/media）。 */
export const localAdapter: ImageBedAdapter = {
  id: 'local',
  async upload(file, _config, alt, { payload }) {
    const format = detectImageFormat(file.buffer)
    if (!format) throw fail('请上传 PNG、JPEG、GIF 或 WebP 图片。', 400)
    const doc = await payload.create({
      collection: 'media',
      data: { alt: alt || '' },
      file: { data: file.buffer, mimetype: format.mimeType, name: file.name, size: file.size },
    })
    return { url: (doc as { url?: string }).url ?? '', mediaId: (doc as { id?: number }).id }
  },
}

/** Cloudinary：签名上传（与源站一致的 sha256 签名 + secure_url 校验）。 */
export const cloudinaryAdapter: ImageBedAdapter = {
  id: 'cloudinary',
  async upload(file, config, _alt) {
    const { cloudinaryCloudName: cloudName, cloudinaryApiKey: apiKey, cloudinaryApiSecret: apiSecret } = config
    if (!cloudName || !apiKey || !apiSecret) throw fail('请先在后台「创作设置」中配置 Cloudinary。', 400)
    if (file.size > MAX_UPLOAD_SIZE) throw fail('图片不能超过 10 MB。', 400)
    const format = detectImageFormat(file.buffer)
    if (!format) throw fail('请上传 PNG、JPEG、GIF 或 WebP 图片。', 400)
    const timestamp = String(Math.floor(Date.now() / 1000))
    const publicId = `xiaoyao-studio/local-${createHash('sha256').update(file.buffer).digest('hex')}`
    const signature = createHash('sha256')
      .update(`overwrite=false&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`)
      .digest('hex')
    const form = new FormData()
    for (const [key, value] of Object.entries({ api_key: apiKey, timestamp, signature, public_id: publicId, overwrite: 'false' })) {
      form.set(key, value)
    }
    form.set('file', new Blob([new Uint8Array(file.buffer)], { type: format.mimeType }), `local.${format.ext}`)
    let res: Response
    try {
      res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(30_000),
        redirect: 'error',
      })
    } catch {
      throw fail('连接 Cloudinary 失败或超时，请重试。')
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => {})
      if (res.status === 401 || res.status === 403) throw fail('Cloudinary 鉴权失败，请检查 API Key 和 API Secret。')
      throw fail(`Cloudinary 上传失败（HTTP ${res.status}），请重试。`)
    }
    const { secure_url: url } = (await res.json()) as { secure_url?: string }
    if (typeof url !== 'string' || !/^https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_.~%/,-]+$/.test(url)) {
      throw fail('Cloudinary 没有返回可验证的 HTTPS 图片地址，请重试。')
    }
    return { url }
  },
}

/** SM.MS 图床：token 鉴权直传。 */
export const smmsAdapter: ImageBedAdapter = {
  id: 'smms',
  async upload(file, config, _alt) {
    if (!config.smmsToken) throw fail('请先在后台「创作设置」中配置 SM.MS Token。', 400)
    if (file.size > MAX_UPLOAD_SIZE) throw fail('图片不能超过 10 MB。', 400)
    const format = detectImageFormat(file.buffer)
    if (!format) throw fail('请上传 PNG、JPEG、GIF 或 WebP 图片。', 400)
    const form = new FormData()
    form.set('file', new Blob([new Uint8Array(file.buffer)], { type: format.mimeType }), file.name || `local.${format.ext}`)
    let res: Response
    try {
      res = await fetch('https://sm.ms/api/v2/upload', {
        method: 'POST',
        headers: { Authorization: config.smmsToken },
        body: form,
        signal: AbortSignal.timeout(30_000),
      })
    } catch {
      throw fail('连接 SM.MS 失败或超时，请重试。')
    }
    const body = (await res.json().catch(() => null)) as { success?: boolean; data?: { url?: string }; message?: string } | null
    if (!res.ok || !body?.success || typeof body.data?.url !== 'string') {
      throw fail(`SM.MS 上传失败：${body?.message || `HTTP ${res.status}`}，请重试。`)
    }
    if (!/^https:\/\/.+/.test(body.data.url)) throw fail('SM.MS 没有返回可用的 HTTPS 图片地址，请重试。')
    return { url: body.data.url }
  },
}

export const imageBedAdapters: Record<string, ImageBedAdapter> = {
  local: localAdapter,
  cloudinary: cloudinaryAdapter,
  smms: smmsAdapter,
}
