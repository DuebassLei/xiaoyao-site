'use client'

import { useEffect, useState } from 'react'
import { COVER_LAYOUTS, renderDefaultCover, type CoverLayout } from '@/lib/studio/cover'
import type { StudioUser } from '@/lib/studio/auth'

type Props = {
  open: boolean
  user: StudioUser | null
  onClose: () => void
  defaultTitle: string
  getHtml: () => string
}

type Feedback = { tone: 'ok' | 'error' | 'busy'; text: string } | null

type WechatAccount = { id: string; name: string }

const APPID_KEY = 'studio-wx-appid'
const SECRET_KEY = 'studio-wx-secret'

export function WechatDialog({ open, user, onClose, defaultTitle, getHtml }: Props) {
  // 超管（admin）使用后台配置的多个公众号账号；其他用户沿用原来的本机凭证输入
  const managed = user?.role === 'admin'
  const [accounts, setAccounts] = useState<WechatAccount[] | null>(null)
  const [accountId, setAccountId] = useState('')
  const [loadError, setLoadError] = useState('')
  const [appId, setAppId] = useState('')
  const [appSecret, setAppSecret] = useState('')
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [digest, setDigest] = useState('')
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [busy, setBusy] = useState(false)
  const [coverMode, setCoverMode] = useState<'template' | 'firstImage'>('template')
  const [templateLayout, setTemplateLayout] = useState<CoverLayout>('duo')
  const [coverTitle, setCoverTitle] = useState('')
  const [coverSubtitle, setCoverSubtitle] = useState('')
  const [coverTags, setCoverTags] = useState('')
  const [coverPreview, setCoverPreview] = useState('')
  const [firstImage, setFirstImage] = useState('')

  useEffect(() => {
    if (!open) return
    setTitle(defaultTitle)
    setAuthor('')
    setDigest('')
    setCoverTitle(defaultTitle)
    setCoverSubtitle('')
    setCoverTags('')
    setFeedback(null)
    setBusy(false)
    setAccounts(null)
    setLoadError('')
    try {
      const html = getHtml()
      const matched = /<img\b[^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(html)
      const src = (matched?.[1] ?? matched?.[2] ?? '').trim()
      setFirstImage(src)
      setCoverMode(src ? 'firstImage' : 'template')
    } catch {
      setFirstImage('')
      setCoverMode('template')
    }

    let cancelled = false
    if (managed) {
      // 后台配置的账号列表由服务端返回（不含密钥），默认选中第一个
      void (async () => {
        try {
          const res = await fetch('/api/studio/wechat', { credentials: 'include', cache: 'no-store' })
          const data = (await res.json().catch(() => null)) as
            | { ok?: boolean; accounts?: WechatAccount[]; message?: string }
            | null
          if (cancelled) return
          if (!res.ok || !data?.ok) {
            setAccounts([])
            setLoadError(data?.message || '账号列表加载失败，请关闭后重试。')
            return
          }
          const list = data.accounts ?? []
          setAccounts(list)
          setAccountId(prev => (list.some(item => item.id === prev) ? prev : (list[0]?.id ?? '')))
        } catch {
          if (cancelled) return
          setAccounts([])
          setLoadError('无法连接服务器，请稍后重试。')
        }
      })()
    } else {
      try {
        setAppId(localStorage.getItem(APPID_KEY) ?? '')
        setAppSecret(localStorage.getItem(SECRET_KEY) ?? '')
      } catch {
        setAppId('')
        setAppSecret('')
      }
    }
    return () => { cancelled = true }
  }, [open, defaultTitle, managed])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, busy, onClose])

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => {
      try {
        setCoverPreview(
          renderDefaultCover({ title: coverTitle, subtitle: coverSubtitle, tags: coverTags }, templateLayout),
        )
      } catch {
        setCoverPreview('')
      }
    }, 120)
    return () => clearTimeout(timer)
  }, [open, coverTitle, coverSubtitle, coverTags, templateLayout])

  if (!open) return null

  const credentialError = () => {
    if (!/^wx[0-9a-zA-Z]{16}$/.test(appId.trim())) return 'AppID 格式不正确，应为 wx 开头的 18 位字符。'
    if (appSecret.trim().length < 16) return 'AppSecret 长度不正确，请到公众号后台「设置与开发 → 基本配置」重新复制。'
    return ''
  }

  const accountError = () => {
    if (!accountId) return '请先选择公众号账号。'
    if (!accounts?.length) return loadError || '还没有配置公众号账号，请管理员在后台「系统 → 公众号账号」添加。'
    return ''
  }

  const remember = () => {
    try {
      localStorage.setItem(APPID_KEY, appId.trim())
      localStorage.setItem(SECRET_KEY, appSecret.trim())
    } catch {
      // 浏览器禁用本地存储时忽略，仅本次可用
    }
  }

  const post = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/studio/wechat', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return (await res.json().catch(() => ({
      ok: false,
      message: `服务返回异常（HTTP ${res.status}）。`,
    }))) as { ok: boolean; message?: string; mediaId?: string }
  }

  const verify = async () => {
    const error = managed ? accountError() : credentialError()
    if (error) {
      setFeedback({ tone: 'error', text: error })
      return
    }
    setBusy(true)
    setFeedback({ tone: 'busy', text: '正在向微信验证凭证…' })
    try {
      const data = await post(
        managed
          ? { action: 'verify', accountId }
          : { action: 'verify', appId: appId.trim(), appSecret: appSecret.trim() },
      )
      if (data.ok) {
        remember()
        setFeedback({ tone: 'ok', text: '凭证有效，可以推送草稿。' })
      } else {
        setFeedback({ tone: 'error', text: data.message || '凭证验证失败。' })
      }
    } catch {
      setFeedback({ tone: 'error', text: '无法连接服务器，请稍后重试。' })
    } finally {
      setBusy(false)
    }
  }

  const push = async () => {
    const error = managed ? accountError() : credentialError()
    if (error) {
      setFeedback({ tone: 'error', text: error })
      return
    }
    if (!title.trim()) {
      setFeedback({ tone: 'error', text: '请填写文章标题。' })
      return
    }
    const html = getHtml()
    if (!html) {
      setFeedback({ tone: 'error', text: '正文为空，写点内容再推送。' })
      return
    }
    setBusy(true)
    setFeedback({ tone: 'busy', text: '正在上传图片并创建草稿…' })
    try {
      const data = await post({
        action: 'push',
        ...(managed ? { accountId } : { appId: appId.trim(), appSecret: appSecret.trim() }),
        title: title.trim(),
        author: author.trim(),
        digest: digest.trim(),
        content: html,
        cover:
          coverMode === 'template'
            ? renderDefaultCover(
                {
                  title: coverTitle.trim() || title.trim() || defaultTitle,
                  subtitle: coverSubtitle,
                  tags: coverTags,
                },
                templateLayout,
              )
            : undefined,
      })
      if (data.ok) {
        remember()
        setFeedback({
          tone: 'ok',
          text: `已推送到公众号草稿箱（media_id：${data.mediaId}）。请到公众号后台「草稿箱」查看。`,
        })
      } else {
        setFeedback({ tone: 'error', text: data.message || '推送失败。' })
      }
    } catch {
      setFeedback({ tone: 'error', text: '无法连接服务器，请稍后重试。' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-3 backdrop-blur-sm sm:items-center"
      onClick={() => {
        if (!busy) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="推送到公众号草稿箱"
        onClick={event => event.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div>
            <h2 className="text-[15px] font-bold text-ink">推送到公众号草稿箱</h2>
            <p className="mt-0.5 text-xs text-muted">
              {managed
                ? '账号由管理员在后台统一配置，AppSecret 只在服务器使用。'
                : '凭证只保存在本机浏览器，不会写入站点数据库。'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink disabled:opacity-40"
            aria-label="关闭"
          >
            ×
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {managed ? (
            <div className="space-y-2">
              <p className="text-xs font-bold text-muted">公众号账号</p>
              {accounts === null ? (
                <div className="grid h-9 place-items-center rounded-lg border border-line bg-canvas text-xs text-muted">
                  正在加载账号…
                </div>
              ) : accounts.length === 0 ? (
                <p className="rounded-lg border border-line bg-canvas px-3 py-2 text-xs leading-relaxed text-muted">
                  {loadError || '还没有配置公众号账号。请管理员在后台「系统 → 公众号账号」添加后再推送。'}
                </p>
              ) : (
                <>
                  <div className="flex gap-2">
                    <select
                      value={accountId}
                      onChange={event => setAccountId(event.target.value)}
                      className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 text-sm text-body outline-none focus:border-primary"
                    >
                      {accounts.map(account => (
                        <option key={account.id} value={account.id}>{account.name}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={verify}
                      disabled={busy}
                      className="h-9 shrink-0 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-body hover:border-primary hover:text-primary disabled:opacity-50"
                    >
                      验证账号
                    </button>
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted">账号密码在服务器端使用；服务器 IP 需加入公众号 IP 白名单。</p>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-bold text-muted">公众号凭证</p>
              <input
                value={appId}
                onChange={event => setAppId(event.target.value)}
                placeholder="AppID（wx 开头）"
                spellCheck={false}
                autoComplete="off"
                className="h-9 w-full rounded-lg border border-line bg-white px-3 text-sm text-body outline-none focus:border-primary"
              />
              <input
                value={appSecret}
                onChange={event => setAppSecret(event.target.value)}
                placeholder="AppSecret"
                type="password"
                spellCheck={false}
                autoComplete="off"
                className="h-9 w-full rounded-lg border border-line bg-white px-3 text-sm text-body outline-none focus:border-primary"
              />
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] leading-relaxed text-muted">公众号后台「设置与开发 → 基本配置」获取；服务器 IP 需加入白名单。</p>
                <button
                  type="button"
                  onClick={verify}
                  disabled={busy}
                  className="h-8 shrink-0 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-body hover:border-primary hover:text-primary disabled:opacity-50"
                >
                  验证凭证
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-bold text-muted">文章信息</p>
            <input
              value={title}
              onChange={event => setTitle(event.target.value)}
              placeholder="文章标题（最多 64 字）"
              maxLength={64}
              className="h-9 w-full rounded-lg border border-line bg-white px-3 text-sm text-body outline-none focus:border-primary"
            />
            <div className="flex gap-2">
              <input
                value={author}
                onChange={event => setAuthor(event.target.value)}
                placeholder="作者（选填，≤8 字）"
                maxLength={8}
                className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 text-sm text-body outline-none focus:border-primary"
              />
              <input
                value={digest}
                onChange={event => setDigest(event.target.value)}
                placeholder="摘要（选填，≤120 字）"
                maxLength={120}
                className="h-9 min-w-0 flex-[1.4] rounded-lg border border-line bg-white px-3 text-sm text-body outline-none focus:border-primary"
              />
            </div>
            <p className="text-[11px] leading-relaxed text-muted">正文图片会上传到公众号素材后写入草稿。</p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-muted">封面</p>
              {firstImage && (
                <div className="flex rounded-lg border border-line p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setCoverMode('template')}
                    className={`rounded-md px-2 py-1 transition ${
                      coverMode === 'template' ? 'bg-primary-soft text-primary-deep' : 'text-muted hover:text-body'
                    }`}
                  >
                    模板封面
                  </button>
                  <button
                    type="button"
                    onClick={() => setCoverMode('firstImage')}
                    className={`rounded-md px-2 py-1 transition ${
                      coverMode === 'firstImage' ? 'bg-primary-soft text-primary-deep' : 'text-muted hover:text-body'
                    }`}
                  >
                    正文首图
                  </button>
                </div>
              )}
            </div>
            {coverMode === 'template' && (
              <div className="flex flex-wrap gap-1.5">
                {COVER_LAYOUTS.map(item => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setTemplateLayout(item.value)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                      templateLayout === item.value
                        ? 'border-primary/60 bg-primary-soft text-primary-deep'
                        : 'border-line bg-white text-muted hover:border-primary hover:text-primary'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
            {coverMode === 'template' && (
              <div className="space-y-1.5">
                <input
                  value={coverTitle}
                  onChange={event => setCoverTitle(event.target.value)}
                  placeholder="封面主标题（默认同文章标题）"
                  maxLength={40}
                  className="h-8 w-full rounded-lg border border-line bg-white px-2.5 text-xs text-body outline-none focus:border-primary"
                />
                <div className="flex gap-1.5">
                  <input
                    value={coverSubtitle}
                    onChange={event => setCoverSubtitle(event.target.value)}
                    placeholder="封面副标题（选填）"
                    maxLength={40}
                    className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-white px-2.5 text-xs text-body outline-none focus:border-primary"
                  />
                  <input
                    value={coverTags}
                    onChange={event => setCoverTags(event.target.value)}
                    placeholder="标签（选填，逗号分隔）"
                    maxLength={40}
                    className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-white px-2.5 text-xs text-body outline-none focus:border-primary"
                  />
                </div>
              </div>
            )}
            <div className="overflow-hidden rounded-lg border border-line bg-canvas">
              {coverMode === 'firstImage' && firstImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={firstImage} alt="封面预览" className="aspect-[900/383] w-full object-cover" />
              ) : coverPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverPreview} alt="封面预览" className="aspect-[900/383] w-full object-cover" />
              ) : (
                <div className="grid aspect-[900/383] w-full place-items-center text-xs text-muted">生成封面预览…</div>
              )}
            </div>
            <p className="text-[11px] leading-relaxed text-muted">
              {coverMode === 'firstImage' && firstImage
                ? '使用正文第一张图片作为封面，按 2.35:1 裁切。'
                : '封面文字分主标题、副标题、标签，副标题和标签留空则不显示。'}
            </p>
          </div>
        </div>

        {feedback && (
          <div className="border-t border-line px-5 py-2.5">
            <div
              className={
                feedback.tone === 'ok'
                  ? 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs leading-relaxed text-emerald-800'
                  : feedback.tone === 'error'
                    ? 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700'
                    : 'rounded-lg border border-line bg-canvas px-3 py-2 text-xs leading-relaxed text-muted'
              }
            >
              {feedback.text}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-9 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-body hover:border-primary hover:text-primary disabled:opacity-50"
          >
            取消
          </button>
          <button
            type="button"
            onClick={push}
            disabled={busy || (managed && !accountId)}
            className="h-9 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
          >
            {busy ? '推送中…' : '推送到草稿箱'}
          </button>
        </div>
      </div>
    </div>
  )
}
