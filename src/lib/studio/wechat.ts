// 微信公众号草稿推送（服务端）：验证凭证、上传封面与正文图片、创建草稿。
// 所有失败都转成带中文说明的 WechatError，前端直接展示。
const API_BASE = 'https://api.weixin.qq.com'
const MAX_IMAGE_BYTES = 10 * 1024 * 1024

export class WechatError extends Error {
  readonly code: number

  constructor(code: number, message: string) {
    super(message)
    this.name = 'WechatError'
    this.code = code
  }
}

const ERROR_HINTS: Record<number, string> = {
  [-1]: '微信服务器繁忙，请稍后重试。',
  40001: '凭证无效：AppSecret 不正确，或 access_token 已失效。',
  40013: 'AppID 无效，请检查是否填写正确。',
  40125: 'AppSecret 无效，请到公众号后台「设置与开发 → 基本配置」重新获取。',
  40164: '服务器 IP 不在公众号 IP 白名单内。',
  41005: '图片上传失败：微信没有收到有效的图片文件。',
  45003: '文章标题超过 64 字上限。',
  45004: '摘要超过 120 字上限。',
  45005: '作者超过 8 字上限。',
  48001: '当前公众号没有这个接口权限：草稿箱接口需要已认证的订阅号或服务号。',
}

export function describeWechatError(code: number, errmsg = ''): string {
  if (code === 40164) {
    const ip = /invalid ip ([0-9a-f.:]+)/i.exec(errmsg)?.[1]
    return ip
      ? `服务器 IP（${ip}）不在公众号 IP 白名单内，请到公众号后台「设置与开发 → 基本配置 → IP 白名单」添加后重试。`
      : '服务器 IP 不在公众号 IP 白名单内，请到公众号后台「设置与开发 → 基本配置」添加服务器出口 IP。'
  }
  const hint = ERROR_HINTS[code]
  return hint
    ? `${hint}（errcode ${code}）`
    : `微信接口返回错误：${errmsg || '未知错误'}（errcode ${code}）`
}

async function wxRequest(url: string, init?: RequestInit, timeout = 20000): Promise<Record<string, unknown>> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const res = await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' })
    const text = await res.text()
    let data: Record<string, unknown>
    try {
      data = JSON.parse(text) as Record<string, unknown>
    } catch {
      throw new WechatError(-2, `微信接口返回了非 JSON 响应（HTTP ${res.status}），请稍后重试。`)
    }
    if (typeof data.errcode === 'number' && data.errcode !== 0) {
      throw new WechatError(data.errcode, describeWechatError(data.errcode, String(data.errmsg ?? '')))
    }
    return data
  } catch (err) {
    if (err instanceof WechatError) throw err
    if ((err as Error).name === 'AbortError') {
      throw new WechatError(-3, '连接微信接口超时，请检查服务器网络是否能访问 api.weixin.qq.com。')
    }
    throw new WechatError(-4, `无法连接微信接口：${(err as Error).message}`)
  } finally {
    clearTimeout(timer)
  }
}

/** 验证 AppID / AppSecret，成功返回 access_token */
export async function verifyWechatCredentials(appId: string, appSecret: string): Promise<string> {
  const data = await wxRequest(`${API_BASE}/cgi-bin/stable_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grant_type: 'client_credential', appid: appId, secret: appSecret, force_refresh: false }),
  })
  if (!data.access_token) throw new WechatError(-5, '微信没有返回 access_token，请检查 AppID / AppSecret。')
  return String(data.access_token)
}

type ImagePayload = { buffer: Buffer; contentType: string; filename: string }

function assertPublicUrl(raw: string) {
  const url = new URL(raw)
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new WechatError(-9, '正文图片只支持 http/https 或本地上传的图片。')
  }
  const host = url.hostname.toLowerCase()
  const isPrivate =
    host === 'localhost' ||
    host.endsWith('.local') ||
    host === '::1' ||
    /^(127\.|10\.|0\.|169\.254\.)/.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  if (isPrivate) throw new WechatError(-9, '不支持从内网地址拉取正文图片。')
}

async function loadImage(src: string): Promise<ImagePayload> {
  if (src.startsWith('data:')) {
    const matched = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(src)
    if (!matched) throw new WechatError(-6, '正文里的图片不是有效的 base64 图片。')
    const buffer = Buffer.from(matched[2], 'base64')
    if (!buffer.byteLength) throw new WechatError(-6, '正文里的图片内容为空。')
    if (buffer.byteLength > MAX_IMAGE_BYTES) throw new WechatError(-7, '单张图片超过 10MB，请压缩后再推送。')
    const ext = matched[1].split('/')[1]?.replace('jpeg', 'jpg') || 'jpg'
    return { buffer, contentType: matched[1], filename: `image.${ext}` }
  }

  if (/^https?:\/\//i.test(src)) {
    assertPublicUrl(src)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 20000)
    try {
      const res = await fetch(src, { signal: controller.signal, cache: 'no-store' })
      if (!res.ok) throw new WechatError(-8, `正文图片下载失败（HTTP ${res.status}），请检查图片链接是否可公开访问。`)
      const contentType = res.headers.get('content-type')?.split(';')[0] || 'image/jpeg'
      if (!contentType.startsWith('image/')) throw new WechatError(-8, '正文图片地址返回的不是图片。')
      const buffer = Buffer.from(await res.arrayBuffer())
      if (!buffer.byteLength) throw new WechatError(-8, '正文图片内容为空。')
      if (buffer.byteLength > MAX_IMAGE_BYTES) throw new WechatError(-7, '单张图片超过 10MB，请压缩后再推送。')
      const ext = contentType.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg'
      return { buffer, contentType, filename: `image.${ext}` }
    } catch (err) {
      if (err instanceof WechatError) throw err
      throw new WechatError(-8, `正文图片下载失败：${(err as Error).message}`)
    } finally {
      clearTimeout(timer)
    }
  }

  throw new WechatError(-9, '正文里存在无法识别的图片地址，请重新上传图片后再推送。')
}

function extractImageSources(html: string): string[] {
  const sources: string[] = []
  const re = /<img\b[^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/gi
  let matched: RegExpExecArray | null
  while ((matched = re.exec(html))) {
    const src = (matched[1] ?? matched[2] ?? '').trim()
    if (src && !sources.includes(src)) sources.push(src)
  }
  return sources
}

async function uploadImage(token: string, image: ImagePayload, kind: 'content' | 'cover'): Promise<string> {
  const form = new FormData()
  form.append('media', new Blob([new Uint8Array(image.buffer)], { type: image.contentType }), image.filename)
  const url =
    kind === 'content'
      ? `${API_BASE}/cgi-bin/media/uploadimg?access_token=${encodeURIComponent(token)}`
      : `${API_BASE}/cgi-bin/material/add_material?access_token=${encodeURIComponent(token)}&type=image`
  const data = await wxRequest(url, { method: 'POST', body: form }, 30000)
  const value = kind === 'content' ? data.url : data.media_id
  if (!value) throw new WechatError(-10, kind === 'content' ? '微信没有返回图片地址。' : '微信没有返回封面素材 ID。')
  return String(value)
}

export type PushDraftInput = {
  appId: string
  appSecret: string
  title: string
  author?: string
  digest?: string
  contentHtml: string
  /** 可选封面（data URL）；不传则用正文第一张图 */
  coverImage?: string
}

/** 上传正文图片并创建公众号草稿，返回草稿 media_id */
export async function pushWechatDraft(input: PushDraftInput): Promise<{ mediaId: string }> {
  const token = await verifyWechatCredentials(input.appId, input.appSecret)
  const sources = extractImageSources(input.contentHtml)
  const coverSource = input.coverImage || sources[0]
  if (!coverSource) {
    throw new WechatError(-11, '还没有可用的封面图，请先在正文插入图片，或使用默认模板封面。')
  }
  const coverMediaId = await uploadImage(token, await loadImage(coverSource), 'cover')

  let html = input.contentHtml
  for (const src of sources) {
    const contentUrl = await uploadImage(token, await loadImage(src), 'content')
    html = html.split(src).join(contentUrl)
  }

  const data = await wxRequest(`${API_BASE}/cgi-bin/draft/add?access_token=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      articles: [
        {
          title: input.title,
          author: input.author || '',
          digest: input.digest || '',
          content: html,
          content_source_url: '',
          thumb_media_id: coverMediaId,
          need_open_comment: 0,
          only_fans_can_comment: 0,
        },
      ],
    }),
  })
  if (!data.media_id) throw new WechatError(-12, '微信没有返回草稿 ID，推送可能未成功。')
  return { mediaId: String(data.media_id) }
}
