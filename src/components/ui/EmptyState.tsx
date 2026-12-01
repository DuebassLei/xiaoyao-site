export function EmptyState({ title = '这里还没有内容', description = '换个关键词试试，或者稍后再来看看。' }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-line bg-white/60 px-6 py-16 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-cream-deep text-2xl">🐋</div>
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="mt-2 text-sm text-muted">{description}</p>
    </div>
  )
}
