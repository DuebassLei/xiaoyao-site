import Link from 'next/link'

import type { ResourceCategoryWithChildren } from '@/lib/data'

export function ResourceTree({
  categories,
  activeSlug,
}: {
  categories: ResourceCategoryWithChildren[]
  activeSlug?: string
}) {
  const itemClass = (active: boolean) =>
    `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
      active ? 'bg-primary-soft text-primary-ink' : 'text-body hover:bg-surface-soft hover:text-ink'
    }`

  return (
    <nav aria-label="资源分类" className="space-y-1">
      <Link href="/resources" aria-current={!activeSlug ? 'page' : undefined} className={itemClass(!activeSlug)}>
        <span aria-hidden="true">🗂️</span>
        全部资源
      </Link>

      {categories.map((root) => {
        const rootActive = root.slug === activeSlug
        return (
          <div key={root.id}>
            <Link
              href={`/resources?c=${root.slug}`}
              aria-current={rootActive ? 'page' : undefined}
              className={itemClass(rootActive)}
            >
              <span aria-hidden="true">{root.icon || '🔗'}</span>
              {root.name}
            </Link>
            {root.children.length > 0 && (
              <div className="ml-4 mt-1 space-y-1 border-l border-line pl-3">
                {root.children.map((child) => (
                  <Link
                    key={child.id}
                    href={`/resources?c=${child.slug}`}
                    aria-current={child.slug === activeSlug ? 'page' : undefined}
                    className={itemClass(child.slug === activeSlug)}
                  >
                    <span aria-hidden="true">{child.icon || '·'}</span>
                    {child.name}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
}
