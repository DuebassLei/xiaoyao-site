import { NextResponse } from 'next/server'

import { getPayloadClient } from '@/lib/payload'
import { clientKey, rateLimit } from '@/lib/rate-limit'
import { WechatError, pushWechatDraft, verifyWechatCredentials } from '@/lib/studio/wechat'

export const dynamic = 'force-dynamic'
export const maxDuration = 90

const MAX_CONTENT_LENGTH = 400_000
const MAX_COVER_LENGTH = 8_000_000

type Payload = {
  action?: unknown
  accountId?: unknown
  appId?: unknown
  appSecret?: unknown
  title?: unknown
  author?: unknown
  digest?: unknown
  content?: unknown
  cover?: unknown
}

function fail(message: string, status = 400, code?: number) {
  return NextResponse.json({ ok: false, message, code }, { status })
}

/** 超管可选账号列表：只返回 id 和名称，AppSecret 不出服务端。 */
export async function GET(request: Request) {
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: request.headers })
  if (!user) return fail('请先登录后再使用后台配置的公众号账号。', 401)
  if ((user as { role?: string }).role !== 'admin') return fail('只有管理员可以使用后台配置的公众号账号。', 403)

  const result = await payload.find({
    collection: 'wechat-accounts',
    limit: 100,
    sort: 'name',
    depth: 0,
    overrideAccess: true,
  })
  const accounts = result.docs.map(doc => ({ id: String(doc.id), name: doc.name }))
  return NextResponse.json({ ok: true, accounts })
}

export async function POST(request: Request) {
  let body: Payload
  try {
    body = (await request.json()) as Payload
  } catch {
    return fail('请求格式不正确。')
  }

  // 限流：防止频繁调用打满服务器或触发微信 IP 封禁（verify 10 次/分钟，push 5 次/分钟）
  const limit = rateLimit(clientKey(request), body.action === 'verify' ? 'wechat-verify' : 'wechat-push', 10, 60_000)
  if (!limit.ok) {
    return fail(`操作过于频繁，请 ${limit.retryAfterSeconds} 秒后再试。`, 429)
  }

  const accountId = String(body.accountId ?? '').trim()
  let appId = String(body.appId ?? '').trim()
  let appSecret = String(body.appSecret ?? '').trim()

  if (accountId) {
    // 后台配置的账号：仅管理员可用，凭证由服务端读取
    const payload = await getPayloadClient()
    const { user } = await payload.auth({ headers: request.headers })
    if (!user) return fail('请先登录后再使用后台配置的公众号账号。', 401)
    if ((user as { role?: string }).role !== 'admin') return fail('只有管理员可以使用后台配置的公众号账号。', 403)

    let account
    try {
      account = await payload.findByID({
        collection: 'wechat-accounts',
        id: accountId,
        depth: 0,
        overrideAccess: true,
      })
    } catch {
      return fail('所选公众号账号不存在，请重新选择。')
    }
    appId = String(account.appId ?? '').trim()
    appSecret = String(account.appSecret ?? '').trim()
    if (!/^wx[0-9a-zA-Z]{16}$/.test(appId) || appSecret.length < 16) {
      return fail('所选公众号账号配置不完整，请管理员在后台「系统 → 公众号账号」检查。')
    }
  } else {
    // 未登录或普通登录用户：沿用本机填写的凭证
    if (!/^wx[0-9a-zA-Z]{16}$/.test(appId)) {
      return fail('AppID 格式不正确，应为 wx 开头的 18 位字符。')
    }
    if (appSecret.length < 16) {
      return fail('AppSecret 长度不正确，请到公众号后台「设置与开发 → 基本配置」重新复制。')
    }
  }

  try {
    if (body.action === 'verify') {
      await verifyWechatCredentials(appId, appSecret)
      return NextResponse.json({ ok: true, message: '凭证有效。' })
    }

    if (body.action === 'push') {
      const title = String(body.title ?? '').trim()
      const author = String(body.author ?? '').trim()
      const digest = String(body.digest ?? '').trim()
      const content = String(body.content ?? '')
      const cover = String(body.cover ?? '')

      if (!title) return fail('请填写文章标题。')
      if (title.length > 64) return fail('文章标题不能超过 64 字。')
      if (author.length > 8) return fail('作者不能超过 8 字。')
      if (digest.length > 120) return fail('摘要不能超过 120 字。')
      if (!content.trim()) return fail('正文为空，写点内容再推送。')
      if (content.length > MAX_CONTENT_LENGTH) return fail('正文过长，请精简后再推送。')
      if (cover && !/^data:image\/(png|jpe?g|webp);base64,/i.test(cover)) {
        return fail('封面图片格式不正确，请使用模板封面或正文首图。')
      }
      if (cover.length > MAX_COVER_LENGTH) return fail('封面图片过大，请重试。')

      const { mediaId } = await pushWechatDraft({
        appId,
        appSecret,
        title,
        author,
        digest,
        contentHtml: content,
        coverImage: cover || undefined,
      })
      return NextResponse.json({ ok: true, mediaId, message: '已推送到公众号草稿箱。' })
    }

    return fail('未知操作。')
  } catch (err) {
    if (err instanceof WechatError) return fail(err.message, 400, err.code)
    return fail(`推送失败：${(err as Error).message || '未知错误'}`, 502)
  }
}
