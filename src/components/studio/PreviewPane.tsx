'use client'

// 排版预览：renderFragment 产出的公众号 HTML 片段放进 iframe（隔离样式，SMIL 动画正常播放）。
import { useMemo } from 'react'

type PreviewPaneProps = {
  html: string
  stats: string
}

export function PreviewPane({ html, stats }: PreviewPaneProps) {
  const srcDoc = useMemo(
    () => `<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;padding:16px;background:#fff;}img{max-width:100%;}</style>
</head><body>${html}</body></html>`,
    [html],
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-canvas">
      <div className="flex items-center justify-between border-b border-line bg-white px-3 py-1.5 text-xs text-muted">
        <span>公众号排版预览</span>
        <span>{stats}</span>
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
