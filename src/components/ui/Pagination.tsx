import Link from 'next/link'

export function Pagination({
  page,
  totalPages,
  basePath,
  params = {},
}: {
  page: number
  totalPages: number
  basePath: string
  params?: Record<string, string | undefined>
}) {
  if (totalPages <= 1) return null

  const href = (target: number) => {
    const search = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value) search.set(key, value)
    })
    if (target > 1) search.set('page', String(target))
    const query = search.toString()
    return query ? `${basePath}?${query}` : basePath
  }

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (item) => item === 1 || item === totalPages || Math.abs(item - page) <= 1,
  )

  return (
    <nav className="mt-10 flex flex-wrap items-center justify-center gap-2" aria-label="分页">
      {page > 1 && (
        <Link href={href(page - 1)} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold hover:border-primary">
          上一页
        </Link>
      )}
      {pages.map((item, index) => {
        const previous = pages[index - 1]
        return (
          <span key={item} className="flex items-center gap-2">
            {previous && item - previous > 1 && <span className="text-muted">…</span>}
            <Link
              href={href(item)}
              aria-current={item === page ? 'page' : undefined}
              className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold transition ${
                item === page ? 'bg-primary text-on-primary' : 'border border-line bg-white hover:border-primary'
              }`}
            >
              {item}
            </Link>
          </span>
        )
      })}
      {page < totalPages && (
        <Link href={href(page + 1)} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold hover:border-primary">
          下一页
        </Link>
      )}
    </nav>
  )
}
