'use client'

import Link from 'next/link'
import { useState } from 'react'

const links = [
  ['首页', '/'],
  ['AI 工具', '/tools'],
  ['提示词', '/prompts'],
  ['文章笔记', '/articles'],
  ['关于本站', '/about'],
]

export function MobileMenu() {
  const [open, setOpen] = useState(false)

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-label="打开导航菜单"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink/10 bg-white text-ink"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          {open ? (
            <>
              <path d="M6 6l12 12" />
              <path d="M18 6L6 18" />
            </>
          ) : (
            <>
              <path d="M4 7h16" />
              <path d="M4 12h16" />
              <path d="M4 17h16" />
            </>
          )}
        </svg>
      </button>

      {open && (
        <div className="absolute inset-x-0 top-full border-b border-line bg-cream px-4 py-4 shadow-lg">
          <div className="mx-auto flex max-w-6xl flex-col gap-1">
            {links.map(([label, href]) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className="rounded-2xl px-4 py-3 text-sm font-semibold hover:bg-ink/5"
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
