'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

type Props = {
  qrUrl: string
  qrName?: string | null
}

export function WeChatQrButton({ qrUrl, qrName }: Props) {
  const [open, setOpen] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)
  const title = qrName || '微信公众号'

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`查看${title}二维码`}
        title={title}
        className="hidden h-10 w-10 items-center justify-center rounded-full border-2 border-line bg-white text-body transition hover:border-primary hover:text-primary-ink lg:flex"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
          <path d="M8.691 2.188C3.998 2.188 0 5.476 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 0 1 .213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .32.26.58.58.58a.562.562 0 0 0 .314-.108l1.917-1.074a.885.885 0 0 1 .673-.091c.774.216 1.593.33 2.44.33.178 0 .355-.005.53-.015-.256-.66-.405-1.365-.405-2.101 0-4.008 3.519-7.26 7.86-7.26.166 0 .33.005.494.015C16.238 4.026 12.788 2.188 8.691 2.188zm-2.6 3.033a1.008 1.008 0 1 1 0 2.016 1.008 1.008 0 0 1 0-2.016zm5.198 0a1.008 1.008 0 1 1 0 2.016 1.008 1.008 0 0 1 0-2.016zm4.37 4.518c-3.86 0-6.999 2.666-6.999 5.954 0 3.288 3.14 5.954 7 5.954.712 0 1.403-.095 2.055-.27a.722.722 0 0 1 .549.075l1.437.805a.49.49 0 0 0 .268.088c.262 0 .476-.216.476-.48 0-.06-.023-.116-.041-.175l-.31-1.17a.527.527 0 0 1 .178-.55c1.497-1.154 2.463-2.876 2.463-4.794 0-3.288-3.139-5.954-7-5.954zm-2.329 2.61a.89.89 0 1 1 0 1.78.89.89 0 0 1 0-1.78zm4.658 0a.89.89 0 1 1 0 1.78.89.89 0 0 1 0-1.78z" />
        </svg>
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="关闭二维码弹窗"
            onClick={() => setOpen(false)}
            className="absolute inset-0 cursor-default bg-ink/45 backdrop-blur-sm"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="wechat-qr-title"
            className="relative w-full max-w-xs rounded-2xl border border-line bg-white p-6 shadow-card"
          >
            <button
              ref={closeRef}
              type="button"
              onClick={() => setOpen(false)}
              aria-label="关闭"
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-surface-soft hover:text-ink"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12" />
                <path d="M18 6L6 18" />
              </svg>
            </button>

            <h2 id="wechat-qr-title" className="text-center text-base font-extrabold tracking-tight">
              {title}
            </h2>
            <p className="mt-1.5 text-center text-xs text-muted">打开微信「扫一扫」，扫码关注</p>

            <div className="mt-5 flex justify-center">
              <div className="rounded-2xl border border-line bg-white p-2.5 shadow-card">
                <img
                  src={qrUrl}
                  alt={`${title}二维码`}
                  width={192}
                  height={192}
                  className="h-48 w-48 rounded-xl object-contain"
                />
              </div>
            </div>

            <p className="mt-4 text-center text-xs text-muted">长按或保存图片，也可在微信中识别二维码关注</p>
          </div>
          </div>,
          document.body,
        )}
    </>
  )
}
