'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const pathname = usePathname()
  const active = href === '/' ? pathname === '/' : pathname.startsWith(href)

  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
        active ? 'bg-primary-soft text-primary-ink' : 'text-body hover:bg-surface-soft hover:text-ink'
      }`}
    >
      {children}
    </Link>
  )
}
