import Link from 'next/link'

import type { Prompt } from '@/payload-types'
import { modelLabels } from '@/lib/format'
import { Badge } from '../ui/Badge'

export function PromptCard({ prompt }: { prompt: Prompt }) {
  return (
    <Link
      href={`/prompts/${prompt.slug}`}
      className="group flex h-full flex-col rounded-3xl border-2 border-transparent bg-white p-5 shadow-[0_8px_0_0_rgba(38,50,56,0.04)] transition hover:-translate-y-1 hover:border-yellow-deep hover:shadow-[0_10px_0_0_rgba(244,180,0,0.14)]"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-extrabold leading-6 group-hover:text-teal-deep">{prompt.title}</h3>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream-deep text-base">✦</span>
      </div>
      {prompt.description && <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted">{prompt.description}</p>}

      <div className="mt-4 flex flex-wrap gap-1.5">
        {(prompt.model || []).slice(0, 3).map((model) => (
          <Badge key={model} tone="outline">{modelLabels[model] ?? model}</Badge>
        ))}
      </div>

      <div className="mt-auto pt-4 text-xs font-semibold text-teal-deep opacity-0 transition group-hover:opacity-100">
        查看提示词 →
      </div>
    </Link>
  )
}
