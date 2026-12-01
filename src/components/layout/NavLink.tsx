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
        active ? 'bg-ink text-white' : 'text-ink/75 hover:bg-ink/5 hover:text-ink'
      }`}
    >
      {children}
    </Link>
  )
}
