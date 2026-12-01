'use client'

import { useState } from 'react'

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-full bg-yellow px-4 py-2 text-xs font-bold text-ink transition hover:bg-yellow-deep"
    >
      {copied ? '已复制 ✓' : '复制提示词'}
    </button>
  )
}
