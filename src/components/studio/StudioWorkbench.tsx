'use client'

// 创作工作台主组件：草稿管理 + Markdown 编辑 + 公众号排版预览 + 导出。
// 未登录：草稿与图片全部本地（IndexedDB + base64）；登录：草稿存 StudioPosts、图片走图床上传。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { EditorPane } from './EditorPane'
import { PreviewPane } from './PreviewPane'
import { StylePanel } from './StylePanel'
import { SvgCardDialog } from './SvgCardDialog'
import { WechatDialog } from './WechatDialog'
import { copyText, copyRichText } from '@/lib/studio/clipboard'
import {
  createDraft, deleteDraft, getDraft, listDrafts, putDraft,
  type StudioDraft, type StudioPrefs,
} from '@/lib/studio/db'
import { fetchImageBed, fetchMe, login as loginRequest, logout as logoutRequest, uploadImage, type StudioUser } from '@/lib/studio/auth'
import { compressImageToDataUrl, dataUrlToFile, newImageId, prefsToRenderOptions, pruneImageMap, resolveImagePlaceholders } from '@/lib/studio/client-utils'
import { checkBannerSpec, plainText, renderFragment } from '@/lib/studio/engine'

type LoginState = { open: boolean; email: string; password: string; error: string; busy: boolean }

type ConfirmRequest = {
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void | Promise<void>
}

export function StudioWorkbench() {
  const [user, setUser] = useState<StudioUser | null>(null)
  const [imageBed, setImageBed] = useState('local')
  const [drafts, setDrafts] = useState<StudioDraft[]>([])
  const [current, setCurrent] = useState<StudioDraft | null>(null)
  const [showDrafts, setShowDrafts] = useState(true)
  const [showStyle, setShowStyle] = useState(true)
  const [svgOpen, setSvgOpen] = useState(false)
  const [wxOpen, setWxOpen] = useState(false)
  const [report, setReport] = useState<string[] | null>(null)
  const [toast, setToast] = useState('')
  const [loginState, setLoginState] = useState<LoginState>({ open: false, email: '', password: '', error: '', busy: false })
  const [confirmState, setConfirmState] = useState<ConfirmRequest | null>(null)
  const [debouncedInput, setDebouncedInput] = useState<{ markdown: string; prefs: StudioPrefs; images?: Record<string, string> } | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  // 编辑器失去焦点后浏览器可能重置 selection，记下最后一次光标位置供工具栏插入使用
  const selectionRef = useRef<{ start: number; end: number } | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const currentIdRef = useRef<string | null>(null)
  currentIdRef.current = current?.id ?? null

  const showToast = useCallback((message: string) => {
    setToast(message)
    setTimeout(() => setToast(prev => (prev === message ? '' : prev)), 2200)
  }, [])

  // 确认弹窗：Esc 关闭
  useEffect(() => {
    if (!confirmState) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setConfirmState(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [confirmState])

  // 初始化：登录态 + 草稿列表
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const me = await fetchMe()
      if (cancelled) return
      setUser(me)
      if (me) {
        const bed = await fetchImageBed()
        if (!cancelled && bed) setImageBed(bed.provider)
        await loadCloudDrafts(cancelled)
      } else {
        const local = await listDrafts()
        if (cancelled) return
        setDrafts(local)
        setCurrent(local[0] ?? createDraft())
      }
    })()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadCloudDrafts = async (cancelled = false) => {
    const res = await fetch('/api/studio-posts?limit=200&sort=-updatedAt', { credentials: 'include' })
    if (!res.ok) return
    const data = (await res.json()) as { docs?: CloudPostDoc[] }
    if (cancelled || !data.docs) return
    const cloud = data.docs.map(cloudToDraft)
    // 与本地草稿合并：已同步的（cloudId）用云端版本，未同步的保留
    const local = await listDrafts()
    const syncedLocalIds = new Set(local.filter(item => item.cloudId).map(item => item.cloudId))
    const merged = [...cloud, ...local.filter(item => !item.cloudId || !syncedLocalIds.has(item.cloudId))]
    setDrafts(merged.sort((a, b) => b.updatedAt - a.updatedAt))
    setCurrent(prev => merged.find(item => item.id === prev?.id) ?? merged[0] ?? null)
  }

  // 当前草稿防抖排版预览
  useEffect(() => {
    if (!current) return
    const timer = setTimeout(() => setDebouncedInput({ markdown: current.markdown, prefs: current.prefs, images: current.images }), 300)
    return () => clearTimeout(timer)
  }, [current])

  const rendered = useMemo(() => {
    if (!debouncedInput) return { html: '', stats: '', issues: [] as string[], blocking: [] as string[] }
    try {
      // 本地图片占位符先解析回真实地址再进排版引擎
      const markdown = resolveImagePlaceholders(debouncedInput.markdown, debouncedInput.images)
      const fragment = renderFragment(markdown, prefsToRenderOptions(debouncedInput.prefs))
      const plain = plainText(markdown)
      return { html: fragment.html, stats: `${plain.length} 字`, issues: fragment.issues, blocking: fragment.blocking }
    } catch {
      return { html: '', stats: '', issues: [] as string[], blocking: [] as string[] }
    }
  }, [debouncedInput])

  // 草稿内容变更：立即更新内存 + 防抖持久化
  const updateCurrent = (patch: Partial<StudioDraft>) => {
    setCurrent(prev => {
      if (!prev) return prev
      const next = { ...prev, ...patch, updatedAt: Date.now() }
      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => void persistDraft(next), 800)
      setDrafts(list => list.map(item => (item.id === next.id ? next : item)))
      return next
    })
  }

  const persistDraft = async (draft: StudioDraft) => {
    // 清理已从正文删除的内嵌图片，控制草稿体积
    const pruned = { ...draft, images: pruneImageMap(draft.markdown, draft.images) }
    if (user && pruned.cloudId) {
      await fetch(`/api/studio-posts/${pruned.cloudId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draftToCloud(pruned)),
      })
    } else {
      await putDraft(pruned)
    }
  }

  const newDraft = () => {
    const draft = createDraft()
    setDrafts(list => [draft, ...list])
    setCurrent(draft)
  }

  const selectDraft = (id: string) => {
    if (current && current.id !== id && saveTimer.current) {
      clearTimeout(saveTimer.current)
      void persistDraft(current)
    }
    const target = drafts.find(item => item.id === id)
    if (target) setCurrent(target)
  }

  const removeDraft = (id: string) => {
    const draft = drafts.find(item => item.id === id)
    if (!draft) return
    setConfirmState({
      title: '删除草稿',
      message: `「${draft.title || '未命名草稿'}」删除后不可恢复。`,
      confirmLabel: '删除',
      onConfirm: async () => {
        if (draft.cloudId) {
          await fetch(`/api/studio-posts/${draft.cloudId}`, { method: 'DELETE', credentials: 'include' })
        } else {
          await deleteDraft(id)
        }
        const rest = drafts.filter(item => item.id !== id)
        setDrafts(rest)
        if (current?.id === id) setCurrent(rest[0] ?? null)
        showToast('已删除草稿')
      },
    })
  }

  /** 本地草稿上传到云端：先把内嵌的 img: 占位图片上传到图床，替换成真实 URL 再推送 */
  const pushDraftToCloud = async (draft: StudioDraft) => {
    let markdown = draft.markdown
    const images = draft.images ?? {}
    const placeholderIds = [...markdown.matchAll(/img:([A-Za-z0-9_-]+)/g)]
      .map(match => match[1])
      .filter((id, index, all) => images[id] && all.indexOf(id) === index)
    try {
      for (const id of placeholderIds) {
        const file = await dataUrlToFile(images[id])
        const url = await uploadImage(file)
        markdown = markdown.replaceAll(`img:${id}`, url)
      }
    } catch (err) {
      showToast((err as Error).message || '内嵌图片上传失败，请重试')
      return
    }
    const res = await fetch('/api/studio-posts', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draftToCloud({ ...draft, markdown })),
    })
    if (!res.ok) {
      showToast('上传到云端失败，请重试')
      return
    }
    const doc = (await res.json()) as { doc?: CloudPostDoc }
    if (doc.doc) {
      const synced: StudioDraft = { ...draft, markdown, images: undefined, id: String(doc.doc.id), cloudId: doc.doc.id }
      setDrafts(list => list.map(item => (item.id === draft.id ? synced : item)))
      if (current?.id === draft.id) setCurrent(synced)
      // 本地记录同步标记后即可清除原本地副本
      await deleteDraft(draft.id)
      showToast('已上传到云端')
    }
  }

  /** 读取插入位置：textarea 聚焦时取实时选区，失焦时回退到最后记录的光标 */
  const readSelection = (markdown: string) => {
    const el = textareaRef.current
    if (el && document.activeElement === el) return { start: el.selectionStart, end: el.selectionEnd }
    const saved = selectionRef.current
    if (!saved) return { start: markdown.length, end: markdown.length }
    return { start: Math.min(saved.start, markdown.length), end: Math.min(saved.end, markdown.length) }
  }

  /** 图片插入：登录走图床，未登录本地压缩后存占位符（编辑器里不出现大段 base64） */
  const insertFiles = async (files: File[]) => {
    const markdown = current?.markdown ?? ''
    const { start: base, end } = readSelection(markdown)
    const inserted: string[] = []
    const addedImages: Record<string, string> = {}
    for (const file of files) {
      try {
        if (user) {
          const alt = file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 40)
          const url = await uploadImage(file, alt)
          inserted.push(`![${alt}](<${url}>)`)
        } else {
          const dataUrl = await compressImageToDataUrl(file)
          const id = newImageId()
          addedImages[id] = dataUrl
          inserted.push(`![](<img:${id}>)`)
        }
      } catch (err) {
        showToast((err as Error).message || '图片插入失败')
      }
    }
    if (inserted.length) {
      const text = markdown.slice(0, base) + inserted.join('\n\n') + '\n\n' + markdown.slice(end)
      updateCurrent({ markdown: text, images: { ...(current?.images ?? {}), ...addedImages } })
      const pos = base + inserted.join('\n\n').length + 2
      selectionRef.current = { start: pos, end: pos }
      requestAnimationFrame(() => {
        textareaRef.current?.focus()
        textareaRef.current?.setSelectionRange(pos, pos)
      })
    }
  }

  const insertAtCursor = (text: string) => {
    const markdown = current?.markdown ?? ''
    const { start: base, end } = readSelection(markdown)
    updateCurrent({ markdown: markdown.slice(0, base) + text + markdown.slice(end) })
    const pos = base + text.length
    selectionRef.current = { start: pos, end: pos }
    requestAnimationFrame(() => {
      textareaRef.current?.focus()
      textareaRef.current?.setSelectionRange(pos, pos)
    })
  }

  const insertGallery = () => {
    insertAtCursor('<\n![图1](<图片地址1>),\n![图2](<图片地址2>)\n>')
  }

  const insertVideo = () => {
    insertAtCursor('```video 《演示片段》\nCASE 01 | 1080P · 24FPS | 00:30 | REC.709\n```')
  }

  const handleCopyRich = async () => {
    if (!rendered.html) return
    const ok = await copyRichText(rendered.html)
    showToast(ok ? '已复制排版全文，去公众号编辑器粘贴' : '复制失败，请重试')
  }

  const handleCopyMarkdown = async () => {
    if (!current) return
    // 复制出的 Markdown 解析成真实图片地址，保证离开本站后仍可用
    const markdown = resolveImagePlaceholders(current.markdown, current.images)
    const ok = await copyText(markdown)
    showToast(ok ? '已复制 Markdown' : '复制失败，请重试')
  }

  const handleDownloadHtml = () => {
    if (!current) return
    const markdown = resolveImagePlaceholders(current.markdown, current.images)
    const fragment = renderFragment(markdown, prefsToRenderOptions(current.prefs))
    const page = `<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(current.title || '公众号排版')}</title></head><body style="margin:0;padding:24px;background:#fff;">${fragment}</body></html>`
    const blob = new Blob([page], { type: 'text/html;charset=utf-8' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `${current.title || 'article'}-公众号排版.html`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  const runCheck = () => {
    if (!current) return
    const issues: string[] = []
    // 排版引擎自查（阻断项排前）：base64 图、飞书临时链接、稿件占位等贴进公众号必出问题
    for (const item of rendered.blocking) issues.push(item)
    for (const item of rendered.issues) if (!rendered.blocking.includes(item)) issues.push(item)
    if (current.prefs.bannerSpec) {
      for (const warning of checkBannerSpec(current.prefs.bannerSpec)) issues.push(`横幅：${warning}`)
    }
    setReport(issues.length ? issues : [])
  }

  const handleLogin = async () => {
    setLoginState(prev => ({ ...prev, busy: true, error: '' }))
    try {
      const me = await loginRequest(loginState.email, loginState.password)
      setUser(me)
      setLoginState({ open: false, email: '', password: '', error: '', busy: false })
      const bed = await fetchImageBed()
      if (bed) setImageBed(bed.provider)
      await loadCloudDrafts()
      showToast('已登录，草稿将保存到云端')
    } catch (err) {
      setLoginState(prev => ({ ...prev, busy: false, error: (err as Error).message }))
    }
  }

  const saveNow = async () => {
    if (!current) return
    if (saveTimer.current) {
      clearTimeout(saveTimer.current)
      saveTimer.current = null
    }
    await persistDraft(current)
    showToast('已保存')
  }

  const clearContent = () => {
    if (!current) return
    setConfirmState({
      title: '清空正文',
      message: '正文内容和内嵌图片都会被清空，该操作不可恢复。',
      confirmLabel: '清空',
      onConfirm: () => {
        updateCurrent({ markdown: '', images: {} })
        showToast('已清空正文')
      },
    })
  }

  const handleLogout = async () => {
    await logoutRequest()
    setUser(null)
    setImageBed('local')
    const local = await listDrafts()
    setDrafts(local)
    setCurrent(local[0] ?? createDraft())
    showToast('已退出登录，回到本地模式')
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-4rem)] w-full max-w-[100rem] flex-col px-3 sm:px-5">
      {/* 顶栏 */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line py-2">
        <button
          type="button"
          onClick={() => setShowDrafts(value => !value)}
          aria-pressed={showDrafts}
          title={showDrafts ? '收起草稿列表' : '展开草稿列表'}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2 text-xs font-bold transition ${
            showDrafts
              ? 'border-primary/60 bg-primary-soft text-primary-ink'
              : 'border-line bg-white text-body hover:border-primary hover:text-primary'
          }`}
        >
          <Icon d={ICONS.panel} />
          草稿 {drafts.length}
        </button>
        <input
          type="text"
          value={current?.title ?? ''}
          onChange={event => updateCurrent({ title: event.target.value })}
          placeholder="文章标题"
          className="h-8 min-w-0 flex-[2] rounded-lg border border-line bg-white px-3 text-sm font-bold outline-none transition focus:border-primary sm:flex-none sm:w-64"
        />
        <span className="flex-1" />
        <div className="flex w-full flex-wrap items-center justify-end gap-1.5 sm:w-auto sm:flex-nowrap">
          <button type="button" onClick={() => void saveNow()} title="保存草稿" className={barBtn}>
            <Icon d={ICONS.save} />
            保存
          </button>
          <button type="button" onClick={clearContent} title="清空正文" className={barDangerBtn}>
            <Icon d={ICONS.trash} />
            清空
          </button>
          <span className="mx-0.5 h-4 w-px bg-line" aria-hidden="true" />
          <button type="button" onClick={handleCopyMarkdown} title="复制 Markdown" aria-label="复制 Markdown" className={barIconBtn}>
            <Icon d={ICONS.code} />
          </button>
          <button type="button" onClick={handleDownloadHtml} title="下载 HTML" aria-label="下载 HTML" className={barIconBtn}>
            <Icon d={ICONS.download} />
          </button>
          <button type="button" onClick={runCheck} title="发布自查" aria-label="发布自查" className={barIconBtn}>
            <Icon d={ICONS.checklist} />
          </button>
          <span className="mx-0.5 h-4 w-px bg-line" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setWxOpen(true)}
            title="推送到公众号草稿箱"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-body transition hover:border-primary hover:text-primary"
          >
            <Icon d={ICONS.send} className="h-3.5 w-3.5" />
            推送微信
          </button>
          <button type="button" onClick={handleCopyRich} title="复制全文到公众号" className={barPrimaryBtn}>
            <Icon d={ICONS.copy} />
            复制全文
          </button>
        </div>
      </div>

      {/* 主体三栏：移动端上下堆叠（编辑区占大头），桌面端左右分栏 */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 py-3 lg:flex-row">
        {showDrafts && (
          <aside className="hidden w-52 shrink-0 flex-col overflow-hidden rounded-2xl border border-line bg-white md:flex">
            <div className="flex items-center justify-between border-b border-line px-3 py-2">
              <span className="text-xs font-extrabold text-muted">{user ? '云端草稿' : '本地草稿'}</span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={newDraft} className="rounded-md px-1 py-0.5 text-xs font-bold text-primary transition hover:bg-primary-soft hover:text-primary-deep">+ 新建</button>
                <button
                  type="button"
                  onClick={() => setShowDrafts(false)}
                  title="收起草稿列表"
                  aria-label="收起草稿列表"
                  className="flex h-6 w-6 items-center justify-center rounded-md text-muted transition hover:bg-surface-soft hover:text-ink"
                >
                  <Icon d={ICONS.chevronLeft} className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
              {drafts.length === 0 && <p className="px-2 py-4 text-xs text-muted">还没有草稿，点「+ 新建」开始。</p>}
              {drafts.map(draft => (
                <div key={draft.id}
                  className={`group mb-1 flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm ${
                    current?.id === draft.id ? 'bg-primary-soft' : 'hover:bg-surface-soft'}`}>
                  <button type="button" onClick={() => selectDraft(draft.id)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[13px] font-bold text-ink">{draft.title || '未命名草稿'}</span>
                    <span className="block text-[11px] text-muted">
                      {draft.cloudId ? '已同步' : user ? '本地未同步' : new Date(draft.updatedAt).toLocaleDateString('zh-CN')}
                    </span>
                  </button>
                  {user && !draft.cloudId && (
                    <button type="button" title="上传到云端" onClick={() => void pushDraftToCloud(draft)}
                      className="hidden text-xs text-primary group-hover:inline">↑</button>
                  )}
                  <button type="button" title="删除" onClick={() => void removeDraft(draft.id)}
                    className="hidden text-xs text-muted hover:text-red-600 dark:hover:text-red-400 group-hover:inline">✕</button>
                </div>
              ))}
            </div>
            {user ? (
              <div className="flex items-center justify-between gap-2 border-t border-line px-3 py-2">
                <span className="min-w-0 truncate text-[11px] text-muted" title={user.email}>
                  {imageBed === 'local' ? '云端 · 本地图库' : `云端 · ${imageBed}`}
                </span>
                <button type="button" onClick={() => void handleLogout()} className="shrink-0 text-[11px] font-bold text-muted transition hover:text-ink">退出</button>
              </div>
            ) : (
              <div className="border-t border-line px-3 py-2">
                <p className="text-[11px] leading-4 text-muted">未登录：草稿与图片保存在本机浏览器。</p>
                <button
                  type="button"
                  onClick={() => setLoginState(prev => ({ ...prev, open: true }))}
                  className="mt-1.5 w-full rounded-md border border-line bg-white py-1 text-[11px] font-bold text-primary-ink transition hover:border-primary"
                >
                  登录，启用云端保存
                </button>
              </div>
            )}
          </aside>
        )}

        <div className="flex min-h-0 min-w-0 flex-[1.6] flex-col overflow-hidden rounded-2xl border border-line bg-white lg:flex-1">
          {current ? (
            <EditorPane
              value={current.markdown}
              onChange={markdown => updateCurrent({ markdown })}
              textareaRef={textareaRef}
              selectionRef={selectionRef}
              onInsertFiles={insertFiles}
              onOpenSvgDialog={() => setSvgOpen(true)}
              onInsertGallery={insertGallery}
              onInsertVideo={insertVideo}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center text-sm text-muted">新建或选择一个草稿开始写作。</div>
          )}
        </div>

        {showStyle && current && (
          <aside className="hidden w-72 shrink-0 overflow-y-auto rounded-2xl border border-line bg-surface-soft p-3 lg:block">
            <StylePanel prefs={current.prefs} onChange={prefs => updateCurrent({ prefs })} />
          </aside>
        )}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-white lg:flex-[1.2]">
          <PreviewPane
            html={rendered.html}
            stats={rendered.stats}
            styleOpen={showStyle}
            onToggleStyle={() => setShowStyle(value => !value)}
          />
        </div>
      </div>

      {/* 自查报告 */}
      {report !== null && (
        <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-2xl rounded-t-2xl border border-line border-b-0 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold">发布自查 {report.length === 0 ? '· 通过' : `· ${report.length} 项`}</h3>
            <button type="button" onClick={() => setReport(null)} className="text-muted hover:text-ink" aria-label="关闭自查报告">✕</button>
          </div>
          {report.length === 0
            ? <p className="mt-2 text-sm text-body">没有发现会在公众号里出问题的地方。</p>
            : (
              <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-sm text-body">
                {report.map((issue, index) => <li key={index}>· {issue}</li>)}
              </ul>
            )}
        </div>
      )}

      <SvgCardDialog open={svgOpen} prefs={current?.prefs ?? null} onClose={() => setSvgOpen(false)} onInsert={insertAtCursor} />
      <WechatDialog
        open={wxOpen}
        user={user}
        onClose={() => setWxOpen(false)}
        defaultTitle={current?.title || '未命名草稿'}
        getHtml={() =>
          current
            ? renderFragment(resolveImagePlaceholders(current.markdown, current.images), prefsToRenderOptions(current.prefs)).html
            : ''
        }
      />

      {/* 登录对话框 */}
      {loginState.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={() => setLoginState(prev => ({ ...prev, open: false }))}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-card" onClick={event => event.stopPropagation()}>
            <h2 className="text-base font-extrabold">登录后使用云端</h2>
            <p className="mt-1 text-xs leading-5 text-muted">草稿保存到云端创作库，图片上传到图床；未登录则全部保存在本机。</p>
            <input type="email" value={loginState.email} placeholder="邮箱"
              onChange={event => setLoginState(prev => ({ ...prev, email: event.target.value }))}
              className="mt-3 h-9 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-primary" />
            <input type="password" value={loginState.password} placeholder="密码"
              onChange={event => setLoginState(prev => ({ ...prev, password: event.target.value }))}
              onKeyDown={event => { if (event.key === 'Enter') void handleLogin() }}
              className="mt-2 h-9 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-primary" />
            {loginState.error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{loginState.error}</p>}
            <button type="button" disabled={loginState.busy || !loginState.email || !loginState.password}
              onClick={() => void handleLogin()}
              className="mt-3 h-9 w-full rounded-lg bg-primary font-bold text-on-primary transition hover:bg-primary-deep disabled:opacity-50">
              {loginState.busy ? '登录中…' : '登录'}
            </button>
          </div>
        </div>
      )}

      {/* 二次确认弹窗（替代原生 confirm） */}
      {confirmState && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 p-4"
          onClick={() => setConfirmState(null)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="studio-confirm-title"
            aria-describedby="studio-confirm-desc"
            className="w-full max-w-md rounded-2xl border border-line bg-white p-5 shadow-card"
            onClick={event => event.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-[18px] w-[18px]"
                  aria-hidden="true"
                >
                  <path d="M10.3 3.9 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
                  <path d="M12 9v4M12 17h.01" />
                </svg>
              </span>
              <div className="min-w-0">
                <h2 id="studio-confirm-title" className="text-base font-extrabold">{confirmState.title}</h2>
                <p id="studio-confirm-desc" className="mt-1 text-sm leading-6 text-body">{confirmState.message}</p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="inline-flex h-9 items-center rounded-lg border border-line bg-white px-4 text-sm font-semibold text-body transition hover:border-primary hover:text-primary"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  const run = confirmState.onConfirm
                  setConfirmState(null)
                  void run()
                }}
                className="inline-flex h-9 items-center rounded-lg bg-red-600 px-4 text-sm font-bold text-white transition hover:bg-red-700"
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-xs font-bold text-canvas shadow-card">
          {toast}
        </div>
      )}
    </div>
  )
}

type CloudPostDoc = {
  id: number | string
  title: string
  content: string
  style?: string
  theme?: string
  customColor?: string | null
  followCard?: boolean
  endMark?: string
  imageFrame?: string
  brandAuthor?: string | null
  brandSlogan?: string | null
  bannerSpec?: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
}

function cloudToDraft(doc: CloudPostDoc): StudioDraft {
  return {
    id: String(doc.id),
    cloudId: doc.id,
    title: doc.title,
    markdown: doc.content,
    prefs: {
      style: doc.style || 'std',
      theme: doc.theme || 'orange',
      customColor: doc.customColor || '',
      followCard: Boolean(doc.followCard),
      endMark: doc.endMark || 'none',
      imageFrame: doc.imageFrame || 'default',
      brandAuthor: doc.brandAuthor || '',
      brandSlogan: doc.brandSlogan || '',
      bannerSpec: doc.bannerSpec ?? null,
    },
    createdAt: Date.parse(doc.createdAt) || Date.now(),
    updatedAt: Date.parse(doc.updatedAt) || Date.now(),
  }
}

function draftToCloud(draft: StudioDraft) {
  return {
    title: draft.title || '未命名草稿',
    content: draft.markdown,
    style: draft.prefs.style,
    theme: draft.prefs.theme,
    customColor: draft.prefs.customColor || null,
    followCard: draft.prefs.followCard,
    endMark: draft.prefs.endMark,
    imageFrame: draft.prefs.imageFrame,
    brandAuthor: draft.prefs.brandAuthor || null,
    brandSlogan: draft.prefs.brandSlogan || null,
    bannerSpec: draft.prefs.bannerSpec,
  }
}

// 顶栏按钮样式与图标（图标统一 24 视图、1.8 描边）
const barBtn = 'inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-body transition hover:border-primary hover:text-primary'
const barIconBtn = 'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-body transition hover:border-primary hover:text-primary'
const barDangerBtn = 'inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-body transition hover:border-red-300 hover:text-red-600 dark:hover:border-red-400/60 dark:hover:text-red-400'
const barPrimaryBtn = 'inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3 text-xs font-bold text-on-primary transition hover:bg-primary-deep'

const ICONS = {
  panel: 'M4 5h16v14H4zM9 5v14',
  save: 'M5 4h11l3 3v13H5zM8 4v5h8M8 20v-6h8v6',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  code: 'M9 7l-5 5 5 5M15 7l5 5-5 5',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  checklist: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12l1.6 1.6L14 10M9 17h6',
  chevronLeft: 'M14 6l-6 6 6 6',
  send: 'M21 3L3 10.5l7 3 3 7L21 3zM10 13.5L21 3',
} as const

function Icon({ d, className = 'h-4 w-4' }: { d: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch)
}
