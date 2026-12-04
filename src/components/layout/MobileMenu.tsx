'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'

import type { ResourceMenuGroup } from './ResourcesMenu'

const links: [string, string][] = [
  ['首页', '/'],
  ['AI 工具', '/tools'],
  ['提示词', '/prompts'],
  ['文章笔记', '/articles'],
  ['写作排版', '/studio'],
  ['作品集', '/works'],
  ['关于本站', '/about'],
]

export function MobileMenu({ resourceGroups = [] }: { resourceGroups?: ResourceMenuGroup[] }) {
  const [open, setOpen] = useState(false)
  const [resourceOpen, setResourceOpen] = useState(false)
  const pathname = usePathname()
  const resourceActive = pathname.startsWith('/resources')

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
            {links.slice(0, 2).map(renderLink)}

            <div>
              <button
                type="button"
                aria-expanded={resourceOpen}
                onClick={() => setResourceOpen((value) => !value)}
                className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                  resourceActive ? 'bg-primary-soft text-primary-ink' : 'text-body hover:bg-surface-soft hover:text-ink'
                }`}
              >
                资源导航
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className={`transition ${resourceOpen ? 'rotate-180' : ''}`}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {resourceOpen && (
                <div className="mt-1 space-y-1">
                  <Link
                    href="/resources"
                    onClick={close}
                    className="block rounded-xl px-4 py-2 text-sm font-semibold text-body hover:bg-surface-soft hover:text-ink"
                  >
                    全部资源
                  </Link>
                  {resourceGroups.map((group) => (
                    <div key={group.slug} className="ml-3 border-l border-line pl-2">
                      <Link
                        href={`/resources?c=${group.slug}`}
                        onClick={close}
                        className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-body hover:bg-surface-soft hover:text-ink"
                      >
                        <span aria-hidden="true">{group.icon}</span>
                        {group.name}
                      </Link>
                      {group.items.map((item) => (
                        <Link
                          key={item.slug}
                          href={`/resources/${item.slug}`}
                          onClick={close}
                          className="block rounded-lg px-3 py-1.5 text-xs text-muted hover:text-primary-ink"
                        >
                          {item.title}
                        </Link>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {links.slice(2).map(renderLink)}
          </nav>
        </div>
      )}
    </div>
  )
}
