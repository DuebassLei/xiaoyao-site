'use client'

// 排版预览：renderFragment 产出的公众号 HTML 片段放进 iframe（隔离样式，SMIL 动画正常播放）。
import { useMemo } from 'react'

type PreviewPaneProps = {
  html: string
  stats: string
  /** 排版设置面板开关（仅桌面端显示） */
  styleOpen?: boolean
  onToggleStyle?: () => void
}

export function PreviewPane({ html, stats, styleOpen, onToggleStyle }: PreviewPaneProps) {
  const srcDoc = useMemo(
    () => `<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;padding:16px;background:#fff;}img{max-width:100%;}</style>
</head><body>${html}</body></html>`,
    [html],
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-canvas">
      <div className="flex items-center justify-between gap-2 border-b border-line bg-white px-3 py-1.5 text-xs text-muted">
        <span>公众号排版预览</span>
        <div className="flex items-center gap-2">
          <span>{stats}</span>
          {onToggleStyle && (
            <button
              type="button"
              onClick={onToggleStyle}
              aria-pressed={styleOpen}
              title="排版设置"
              className={`hidden h-6 items-center gap-1 rounded-md border px-1.5 text-[11px] font-bold transition lg:inline-flex ${
                styleOpen
                  ? 'border-primary/60 bg-primary-soft text-primary-ink'
                  : 'border-line text-body hover:border-primary hover:text-primary'
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <path d="M4 8h16M4 16h16" />
                <circle cx="9" cy="8" r="2" />
                <circle cx="15" cy="16" r="2" />
              </svg>
              排版
            </button>
          )}
        </div>
      </div>
      {html ? (
        <iframe
          title="排版预览"
          srcDoc={srcDoc}
          sandbox="allow-same-origin"
          className="min-h-0 flex-1 border-0 bg-white"
        />
      ) : (
        <div className="flex flex-1 items-center justify-center text-sm text-muted">开始写作后这里会实时预览公众号排版。</div>
      )}
    </div>
  )
}
