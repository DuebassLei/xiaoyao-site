'use client'

import { useState } from 'react'

export function CopyButton({ text }: { text: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('copied')
      window.setTimeout(() => setStatus('idle'), 1800)
    } catch {
      setStatus('failed')
      window.setTimeout(() => setStatus('idle'), 2400)
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-live="polite"
      className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-on-primary transition hover:bg-primary-deep"
    >
      {status === 'copied' ? '已复制 ✓' : status === 'failed' ? '复制失败，请手动选择' : '复制提示词'}
    </button>
  )
}
