// 创作工作台图片上传（登录用户）：按创作设置里的图床配置分发上传，密钥不出服务端。
import { NextResponse } from 'next/server'

import { getPayloadClient } from '@/lib/payload'
import { clientKey, rateLimit } from '@/lib/rate-limit'
import { imageBedAdapters, MAX_UPLOAD_SIZE, type ImageBedConfig } from '@/lib/studio/imagebed'

export const runtime = 'nodejs'

// 当前图床配置（不含密钥），供前端展示
export async function GET(request: Request) {
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: request.headers })
  if (!user) return NextResponse.json({ error: '请先登录后再上传图片。' }, { status: 401 })
  const settings = await payload.findGlobal({ slug: 'studio-settings', overrideAccess: true })
  return NextResponse.json({ provider: settings?.imageBedProvider || 'local' })
}

export async function POST(request: Request) {
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: request.headers })
  if (!user) return NextResponse.json({ error: '请先登录后再上传图片。' }, { status: 401 })

  // 限流：上传走外网图床或落盘，防止高频滥用（20 次/分钟）
  const limit = rateLimit(clientKey(request, user.id), 'studio-upload', 20, 60_000)
  if (!limit.ok) {
    return NextResponse.json(
      { error: `上传过于频繁，请 ${limit.retryAfterSeconds} 秒后再试。` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    )
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return NextResponse.json({ error: '请求不是有效的表单数据。' }, { status: 400 })
  }
  const file = form.get('file')
  const alt = typeof form.get('alt') === 'string' ? String(form.get('alt')) : ''
  if (!(file instanceof File)) return NextResponse.json({ error: '缺少图片文件。' }, { status: 400 })
  if (file.size > MAX_UPLOAD_SIZE) return NextResponse.json({ error: '图片不能超过 10 MB。' }, { status: 400 })

  const settings = await payload.findGlobal({ slug: 'studio-settings', overrideAccess: true })
  const config: ImageBedConfig = {
    provider: settings?.imageBedProvider || 'local',
    cloudinaryCloudName: settings?.cloudinaryCloudName,
    cloudinaryApiKey: settings?.cloudinaryApiKey,
    cloudinaryApiSecret: settings?.cloudinaryApiSecret,
    smmsToken: settings?.smmsToken,
  }
  const adapter = imageBedAdapters[config.provider] ?? imageBedAdapters.local
  const buffer = Buffer.from(await file.arrayBuffer())
  try {
    const result = await adapter.upload(
      { buffer, mimetype: file.type, name: file.name || 'image', size: file.size },
      config,
      alt,
      { payload },
    )
    return NextResponse.json(result)
  } catch (err) {
    const status = typeof (err as { status?: number }).status === 'number' ? (err as { status: number }).status : 502
    return NextResponse.json({ error: (err as Error).message || '图片上传失败，请重试。' }, { status })
  }
}
