export function SearchInput({
  action,
  defaultValue = '',
  placeholder = '搜索工具、文章或提示词',
  name = 'q',
  hidden = {},
}: {
  action: string
  defaultValue?: string
  placeholder?: string
  name?: string
  hidden?: Record<string, string | undefined>
}) {
  return (
    <form
      action={action}
      role="search"
      className="flex w-full items-center gap-2 rounded-full border-2 border-line bg-white p-1.5 shadow-card transition focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15"
    >
      {Object.entries(hidden).map(([key, value]) =>
        value ? <input key={key} type="hidden" name={key} value={value} /> : null,
      )}
      <span className="pl-3 text-muted" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
      </span>
      <input
        name={name}
        defaultValue={defaultValue}
        placeholder={placeholder}
        enterKeyHint="search"
        className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm outline-none placeholder:text-muted"
        aria-label={placeholder}
      />
      <button
        type="submit"
        className="rounded-full bg-primary px-5 py-2 text-sm font-bold text-on-primary transition hover:bg-primary-deep active:translate-y-px"
      >
        搜索
      </button>
    </form>
  )
}
