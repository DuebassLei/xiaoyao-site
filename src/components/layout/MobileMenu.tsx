'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'

const links: [string, string][] = [
  ['首页', '/'],
  ['AI 工具', '/tools'],
  ['资源导航', '/resources'],
  ['提示词', '/prompts'],
  ['文章笔记', '/articles'],
  ['写作排版', '/studio'],
  ['作品集', '/works'],
  ['关于本站', '/about'],
]

export function MobileMenu() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  const close = () => setOpen(false)

  const renderLink = ([label, href]: [string, string]) => {
    const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? 'page' : undefined}
        onClick={close}
        className={`rounded-2xl px-4 py-3 text-sm font-semibold transition ${
          active ? 'bg-primary-soft text-primary-ink' : 'text-body hover:bg-surface-soft hover:text-ink'
        }`}
      >
        {label}
      </Link>
    )
  }

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-label={open ? '关闭导航菜单' : '打开导航菜单'}
        aria-expanded={open}
        aria-controls="mobile-nav"
        onClick={() => setOpen((value) => !value)}
        className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-line bg-white text-ink"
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
        <div id="mobile-nav" className="absolute inset-x-0 top-full max-h-[calc(100vh-4rem)] overflow-y-auto border-b border-line bg-white px-4 py-4 shadow-lg">
          <nav aria-label="移动端导航" className="mx-auto flex max-w-6xl flex-col gap-1">
            {links.map(renderLink)}
          </nav>
        </div>
      )}
    </div>
  )
}
