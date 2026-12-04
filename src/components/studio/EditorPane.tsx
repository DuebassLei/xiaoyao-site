'use client'

// 创作编辑器：Markdown textarea + 工具栏（选区格式化 / 插入卡片 / 图片插入）。
// 格式化逻辑来自排版引擎的 editor-format（与源站一致的 Markdown 产物）。
import { useRef, type ChangeEvent, type ClipboardEvent, type DragEvent, type KeyboardEvent, type MouseEvent, type RefObject } from 'react'

import { emphasisFormats, insertFormats, formatSelection } from '@/lib/studio/engine'

type EditorPaneProps = {
  value: string
  onChange: (value: string) => void
  textareaRef: RefObject<HTMLTextAreaElement | null>
  /** 记录最后一次光标位置：工具栏按钮会让 textarea 失焦，插入时回退到这里 */
  selectionRef: { current: { start: number; end: number } | null }
  onInsertFiles: (files: File[]) => Promise<void>
  onOpenSvgDialog: () => void
  onInsertGallery: () => void
  onInsertVideo: () => void
}

export function EditorPane({ value, onChange, textareaRef, selectionRef, onInsertFiles, onOpenSvgDialog, onInsertGallery, onInsertVideo }: EditorPaneProps) {
  const imageInputRef = useRef<HTMLInputElement>(null)

  const syncSelection = () => {
    const el = textareaRef.current
    if (el) selectionRef.current = { start: el.selectionStart, end: el.selectionEnd }
  }

  const readCursor = () => {
    const el = textareaRef.current
    if (!el) return 0
    if (document.activeElement === el) return el.selectionStart
    return selectionRef.current?.start ?? el.selectionStart
  }

  /** 工具栏按下时不让 textarea 失焦，保证实时光标可用（下拉框除外） */
  const keepEditorFocus = (event: MouseEvent<HTMLButtonElement>) => event.preventDefault()

  /** 应用格式化并恢复光标 */
  const applyFormat = (id: string) => {
    const el = textareaRef.current
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const result = formatSelection(value, start, end, id)
    onChange(result.text)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(result.start, result.end)
    })
  }

  const replaceSelection = (text: string) => {
    const el = textareaRef.current
    if (!el) {
      onChange(value + text)
      return
    }
    const start = el.selectionStart
    const end = el.selectionEnd
    const next = value.slice(0, start) + text + value.slice(end)
    onChange(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + text.length, start + text.length)
    })
  }

  const pickFiles = () => imageInputRef.current?.click()

  const handleFiles = async (files: FileList | File[] | null) => {
    if (!files) return
    const images = Array.from(files).filter(file => file.type.startsWith('image/'))
    if (images.length) await onInsertFiles(images)
  }

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = event.clipboardData?.files
    if (files && files.length > 0 && Array.from(files).some(file => file.type.startsWith('image/'))) {
      event.preventDefault()
      void handleFiles(files)
    }
  }

  const onDrop = (event: DragEvent<HTMLTextAreaElement>) => {
    const files = event.dataTransfer?.files
    if (files && files.length > 0 && Array.from(files).some(file => file.type.startsWith('image/'))) {
      event.preventDefault()
      void handleFiles(files)
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(event.ctrlKey || event.metaKey)) return
    const key = event.key.toLowerCase()
    if (key === 'b') { event.preventDefault(); applyFormat('bold') }
    else if (key === 'i') { event.preventDefault(); applyFormat('highlight') }
    else if (key === 'u') { event.preventDefault(); applyFormat('underline') }
    else if (event.shiftKey && key === 'k') { event.preventDefault(); replaceSelection(`[链接文字](<${window.getSelection()?.toString() || '链接地址'}>)`) }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* 移动端单行横向滚动，桌面端换行铺开 */}
      <div className="flex flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar border-b border-line bg-white px-2 py-1.5 lg:flex-wrap lg:overflow-x-visible">
        {emphasisFormats.map(item => (
          <button
            key={item.id}
            type="button"
            title={item.label}
            onMouseDown={keepEditorFocus}
            onClick={() => applyFormat(item.id)}
            className="h-7 min-w-7 shrink-0 rounded-md border border-line px-1.5 text-xs font-bold text-body hover:border-primary hover:text-primary"
          >
            {item.symbol}
          </button>
        ))}
        <ToolbarSep />
        <SelectButton label="H" title="标题" options={[
          { label: 'H1 大标题', value: '# ' }, { label: 'H2 章节标题', value: '## ' }, { label: 'H3 小节标题', value: '### ' },
        ]} onPick={prefix => {
          const start = value.lastIndexOf('\n', Math.max(readCursor() - 1, 0)) + 1
          replaceSelectionAt(start, start, prefix)
        }} />
        <SelectButton label="列表" title="列表" options={[
          { label: '无序列表', value: '- ' }, { label: '有序列表', value: '1. ' }, { label: '任务清单', value: '- [ ] ' },
        ]} onPick={prefix => {
          const start = value.lastIndexOf('\n', Math.max(readCursor() - 1, 0)) + 1
          replaceSelectionAt(start, start, prefix)
        }} />
        <button type="button" title="链接" onMouseDown={keepEditorFocus} onClick={() => replaceSelection('[链接文字](<链接地址>)')}
          className="tool-btn">链</button>
        <ToolbarSep />
        {insertFormats[0].items.map(([id, label]) => (
          <button key={id} type="button" title={label} onMouseDown={keepEditorFocus} onClick={() => applyFormat(id)} className="tool-btn">{label}</button>
        ))}
        <ToolbarSep />
        {insertFormats[1].items.map(([id, label]) => (
          <button key={id} type="button" title={label} onMouseDown={keepEditorFocus} onClick={() => applyFormat(id)} className="tool-btn">{label}</button>
        ))}
        <ToolbarSep />
        <button type="button" title="图片与图注" onMouseDown={keepEditorFocus} onClick={pickFiles} className="tool-btn">图片</button>
        <button type="button" title="长图卡" onMouseDown={keepEditorFocus} onClick={() => applyFormat('long')} className="tool-btn">长图</button>
        <button type="button" title="横滑图集" onMouseDown={keepEditorFocus} onClick={onInsertGallery} className="tool-btn">图集</button>
        <button type="button" title="视频装裱卡" onMouseDown={keepEditorFocus} onClick={onInsertVideo} className="tool-btn">视频</button>
        <button type="button" title="分隔线" onMouseDown={keepEditorFocus} onClick={() => applyFormat('rule')} className="tool-btn">—</button>
        <button type="button" title="SVG 动画卡（8 种）" onMouseDown={keepEditorFocus} onClick={onOpenSvgDialog}
          className="tool-btn border-primary/60 bg-primary-soft font-bold text-primary-ink hover:border-primary">动画卡</button>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            void handleFiles(event.target.files)
            event.target.value = ''
          }}
        />
      </div>

      <textarea
        ref={textareaRef}
        value={value}
        onChange={event => onChange(event.target.value)}
        onSelect={syncSelection}
        onClick={syncSelection}
        onKeyUp={syncSelection}
        onPaste={onPaste}
        onDrop={onDrop}
        onKeyDown={onKeyDown}
        placeholder={'# 文章标题\n\n在这里开始写作。支持 Markdown 语法：**加粗**、列表、表格、代码块；可直接粘贴截图或拖入图片。'}
        spellCheck={false}
        className="min-h-0 flex-1 resize-none bg-white px-4 py-3 font-mono text-[13px] leading-6 text-body outline-none"
      />
      <p className="border-t border-line bg-surface-soft px-3 py-1.5 text-xs text-muted">
        支持粘贴截图 / 拖拽图片 / Ctrl+B 加粗 · 公众号特殊语法：==色块强调++主题色下划线[!TIP] 提示卡
      </p>
    </div>
  )

  function replaceSelectionAt(start: number, end: number, text: string) {
    const next = value.slice(0, start) + text + value.slice(end)
    onChange(next)
    requestAnimationFrame(() => {
      textareaRef.current?.focus()
      textareaRef.current?.setSelectionRange(start + text.length, start + text.length)
    })
  }
}

function ToolbarSep() {
  return <span className="mx-0.5 h-4 w-px shrink-0 bg-line" aria-hidden="true" />
}

function SelectButton({ label, title, options, onPick }: {
  label: string
  title: string
  options: { label: string; value: string }[]
  onPick: (value: string) => void
}) {
  return (
    <select
      title={title}
      defaultValue=""
      onChange={event => {
        if (event.target.value) onPick(event.target.value)
        event.target.value = ''
      }}
      className="tool-btn cursor-pointer"
    >
      <option value="" disabled>{label}</option>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  )
}
