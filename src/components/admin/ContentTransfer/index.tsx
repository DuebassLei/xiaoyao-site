'use client'

/**
 * 后台自定义视图：内容导入导出（/admin/content-transfer）
 *
 * - 导出：五类内容（文章/工具/资源/提示词/作品）支持单条、多条（slug 列表）与全部导出，
 *   打包为 zip 下载；也可一键导出全部类型。
 * - 导入：上传若干 .md 内容文件或一个 .zip 压缩包，逐条解析校验后以草稿写入；
 *   slug 冲突跳过，失败逐条提示，不影响其它条目。
 *
 * 会话鉴权由 API 端完成（未登录/无权限时展示后端返回的错误信息）。
 */
import React, { useRef, useState } from 'react'

type Kind = 'article' | 'tool' | 'resource' | 'prompt' | 'work'

const KIND_ITEMS: { kind: Kind; label: string; hint: string }[] = [
  { kind: 'article', label: '文章笔记', hint: 'articles' },
  { kind: 'tool', label: 'AI 工具', hint: 'tools' },
  { kind: 'resource', label: '资源导航', hint: 'resources' },
  { kind: 'prompt', label: '提示词', hint: 'prompts' },
  { kind: 'work', label: '作品', hint: 'works' },
]

type ImportOutcome = { file: string; kind?: string; slug?: string; reason?: string; errors?: string[] }

type ImportResult = { total: number; created: ImportOutcome[]; skipped: ImportOutcome[]; failed: ImportOutcome[] }

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

function parseSlugs(raw: string): string[] {
  return [...new Set(raw.split(/[\s,，;；]+/).map(s => s.trim()).filter(Boolean))]
}

export function ContentTransfer() {
  const [slugInputs, setSlugInputs] = useState<Record<Kind, string>>({
    article: '',
    tool: '',
    resource: '',
    prompt: '',
    work: '',
  })
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const [pickedFiles, setPickedFiles] = useState<string>('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function exportZip(kind: Kind | 'all', slugInput?: string) {
    const busyKey = kind === 'all' ? 'all' : kind
    setBusy(busyKey)
    setError(null)
    setNotice(null)
    try {
      const body: Record<string, unknown> = { kind }
      const slugs = slugInput !== undefined ? parseSlugs(slugInput) : []
      if (kind !== 'all' && slugs.length > 0) body.slugs = slugs

      const res = await fetch('/api/admin-content/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null
        setError(data?.error ?? `导出失败（HTTP ${res.status}）`)
        return
      }
      const disposition = res.headers.get('Content-Disposition') ?? ''
      const match = /filename="?([^";]+)"?/.exec(disposition)
      const blob = await res.blob()
      downloadBlob(blob, match?.[1] ?? 'xiaoyao-export.zip')
      setNotice(
        kind === 'all'
          ? '五类内容已打包下载。'
          : `${KIND_ITEMS.find(i => i.kind === kind)?.label ?? kind} 已打包下载${slugs.length > 0 ? `（${slugs.length} 条指定条目）` : ''}。`,
      )
    } catch {
      setError('导出请求失败，请检查网络后重试。')
    } finally {
      setBusy(null)
    }
  }

  async function importFiles() {
    const input = fileInputRef.current
    const files = input?.files
    if (!files || files.length === 0) {
      setError('请先选择 .md 内容文件或 .zip 压缩包。')
      return
    }
    setBusy('import')
    setError(null)
    setNotice(null)
    setImportResult(null)
    try {
      const form = new FormData()
      for (const file of files) form.append('files', file)
      const res = await fetch('/api/admin-content/import', { method: 'POST', body: form })
      const data = (await res.json().catch(() => null)) as
        | (ImportResult & { ok?: boolean; error?: string })
        | null
      if (!res.ok) {
        setError(data?.error ?? `导入失败（HTTP ${res.status}）`)
        return
      }
      if (data) setImportResult(data)
    } catch {
      setError('导入请求失败，请检查网络后重试。')
    } finally {
      setBusy(null)
      if (input) input.value = ''
      setPickedFiles('')
    }
  }

  function onPickFiles() {
    const files = fileInputRef.current?.files
    setPickedFiles(files && files.length > 0 ? Array.from(files).map(f => f.name).join('、') : '')
  }

  return (
    <div className="xy-transfer">
      <div className="xy-transfer__header">
        <h1>内容导入导出</h1>
        <p>
          导出为 Markdown 内容文件并打包成 zip，可直接再导入本站或配合发布接口使用；
          导入的内容一律以<b>草稿</b>写入，slug 冲突时跳过不覆盖。发布与可见性请在对应集合里确认后再操作。
        </p>
      </div>

      {error && <div className="xy-transfer__alert xy-transfer__alert--error">{error}</div>}
      {notice && <div className="xy-transfer__alert xy-transfer__alert--ok">{notice}</div>}

      <section className="xy-transfer__panel">
        <h2>导出</h2>
        <p className="xy-transfer__panel-hint">
          每类内容支持「导出全部」或按 slug 导出单条/多条（多个 slug 用空格或逗号分隔）。
        </p>
        <div className="xy-transfer__grid">
          {KIND_ITEMS.map(item => (
            <div className="xy-transfer__card" key={item.kind}>
              <div className="xy-transfer__card-head">
                <span className="xy-transfer__card-title">{item.label}</span>
                <span className="xy-transfer__card-hint">{item.hint}</span>
              </div>
              <input
                className="xy-transfer__input"
                type="text"
                placeholder="按 slug 导出：如 ai-tools-overview（留空则导出全部）"
                value={slugInputs[item.kind]}
                onChange={e => setSlugInputs(prev => ({ ...prev, [item.kind]: e.target.value }))}
              />
              <div className="xy-transfer__actions">
                <button
                  className="xy-transfer__btn xy-transfer__btn--primary"
                  type="button"
                  disabled={busy !== null}
                  onClick={() => exportZip(item.kind)}
                >
                  {busy === item.kind ? '导出中…' : '导出全部'}
                </button>
                <button
                  className="xy-transfer__btn"
                  type="button"
                  disabled={busy !== null || parseSlugs(slugInputs[item.kind]).length === 0}
                  onClick={() => exportZip(item.kind, slugInputs[item.kind])}
                >
                  导出选中
                </button>
              </div>
            </div>
          ))}
        </div>
        <button
          className="xy-transfer__btn xy-transfer__btn--wide"
          type="button"
          disabled={busy !== null}
          onClick={() => exportZip('all')}
        >
          {busy === 'all' ? '打包中…' : '导出全部类型（一个 zip）'}
        </button>
      </section>

      <section className="xy-transfer__panel">
        <h2>导入</h2>
        <p className="xy-transfer__panel-hint">
          支持多个 .md 内容文件或一个 .zip 压缩包（≤20MB，zip 内只取 .md）。
          front matter 需带 kind 字段，格式与导出文件一致。
        </p>
        <label className="xy-transfer__file">
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.zip"
            multiple
            onChange={onPickFiles}
          />
          {pickedFiles ? (
            <span className="xy-transfer__file-picked">{pickedFiles}</span>
          ) : (
            <span className="xy-transfer__file-hint">点击选择文件（可多选）</span>
          )}
        </label>
        <button
          className="xy-transfer__btn xy-transfer__btn--primary xy-transfer__btn--wide"
          type="button"
          disabled={busy !== null}
          onClick={importFiles}
        >
          {busy === 'import' ? '导入中…' : '开始导入'}
        </button>

        {importResult && (
          <div className="xy-transfer__result">
            <p className="xy-transfer__result-summary">
              共解析 {importResult.total} 条：创建 {importResult.created.length} ·
              跳过 {importResult.skipped.length} · 失败 {importResult.failed.length}
            </p>
            {importResult.created.length > 0 && (
              <ul>
                {importResult.created.map(item => (
                  <li key={`c-${item.file}`}>
                    已创建草稿（{item.kind}）：{item.slug ?? item.file}
                  </li>
                ))}
              </ul>
            )}
            {importResult.skipped.length > 0 && (
              <ul>
                {importResult.skipped.map(item => (
                  <li key={`s-${item.file}`}>
                    跳过：{item.file} —— {item.reason}
                  </li>
                ))}
              </ul>
            )}
            {importResult.failed.length > 0 && (
              <ul className="xy-transfer__result-failed">
                {importResult.failed.map(item => (
                  <li key={`f-${item.file}`}>
                    失败：{item.file} —— {item.reason}
                    {item.errors && item.errors.length > 0 && (
                      <ul>
                        {item.errors.map(detail => (
                          <li key={detail}>{detail}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  )
}

export default ContentTransfer
