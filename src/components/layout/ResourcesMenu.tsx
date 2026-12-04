'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { NavLink } from './NavLink'

export type ResourceMenuGroup = {
  name: string
  slug: string
  icon: string
  items: { title: string; slug: string; host: string }[]
}

export function ResourcesMenu({ groups }: { groups: ResourceMenuGroup[] }) {
  const pathname = usePathname()
  const active = pathname.startsWith('/resources')

  if (groups.length === 0) {
    return <NavLink href="/resources">资源导航</NavLink>
  }

  return (
    <div className="group relative">
      <Link
        href="/resources"
        aria-haspopup="true"
        aria-current={active ? 'page' : undefined}
        className={`inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
          active ? 'bg-primary-soft text-primary-ink' : 'text-body hover:bg-surface-soft hover:text-ink'
        }`}
      >
        资源导航
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="transition group-hover:rotate-180"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </Link>

      <div className="invisible absolute left-0 top-full z-50 pt-2 opacity-0 transition duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        <div className="w-[min(38rem,calc(100vw-2rem))] rounded-3xl border border-line bg-white p-4 shadow-xl">
          <div className="grid gap-3 sm:grid-cols-2">
            {groups.map((group) => (
              <div key={group.slug} className="rounded-2xl bg-surface-soft/60 p-3">
                <Link
                  href={`/resources?c=${group.slug}`}
                  className="flex items-center gap-1.5 text-sm font-extrabold text-ink hover:text-primary-ink"
                >
                  <span aria-hidden="true">{group.icon}</span>
                  {group.name}
                </Link>
                <ul className="mt-2 space-y-1">
                  {group.items.map((item) => (
                    <li key={item.slug}>
                      <Link
                        href={`/resources/${item.slug}`}
                        className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs text-body transition hover:bg-white hover:text-primary-ink"
                      >
                        <span className="truncate font-semibold">{item.title}</span>
                        <span className="shrink-0 text-muted">{item.host}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <Link
            href="/resources"
            className="mt-3 flex items-center justify-center rounded-2xl bg-primary-soft px-4 py-2.5 text-sm font-bold text-primary-ink transition hover:bg-primary-line/50"
          >
            查看全部资源 →
          </Link>
        </div>
      </div>
    </div>
  )
}
