'use client'

import { useState } from 'react'

type Props = {
  src: string
  alt: string
  /** 详情页传入原图链接，加载失败时展示「在新窗口打开」兜底；卡片内不传 */
  fallbackHref?: string
  className?: string
}

export function ExampleImage({ src, alt, fallbackHref, className }: Props) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div className="flex h-full min-h-40 flex-col items-center justify-center gap-3 bg-surface-soft px-6 py-10 text-center">
        <svg
          viewBox="0 0 24 24"
          className="h-8 w-8 text-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 5h18v14H3z" />
          <path d="m3 15 4.5-4.5 3.5 3.5 4-4L21 15" />
          <path d="M10.5 8.5h.01" />
        </svg>
        <p className="text-sm font-semibold text-body">示例图链接无法预览</p>
        <p className="text-xs text-muted">可能已被删除、有防盗链或链接不是图片直链</p>
        {fallbackHref && (
          <a
            href={fallbackHref}
            target="_blank"
            rel="noreferrer noopener"
            className="rounded-full border-2 border-line bg-white px-4 py-1.5 text-xs font-bold text-primary-ink transition hover:border-primary"
          >
            在新窗口打开原图 ↗
          </a>
        )}
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  )
}
