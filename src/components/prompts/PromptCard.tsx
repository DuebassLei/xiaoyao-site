import Link from 'next/link'

import type { Prompt } from '@/payload-types'
import { modelLabels } from '@/lib/format'
import { Badge } from '../ui/Badge'

export function promptExampleImageUrl(prompt: Prompt): string | null {
  const external = prompt.exampleImageUrl?.trim()
  if (external) return external
  const media = prompt.exampleImage && typeof prompt.exampleImage === 'object' ? prompt.exampleImage : null
  if (!media) return null
  return media.sizes?.card?.url || media.sizes?.thumbnail?.url || media.url || null
}

export function PromptCard({ prompt }: { prompt: Prompt }) {
  const image = prompt.exampleImage && typeof prompt.exampleImage === 'object' ? prompt.exampleImage : null
  const imageUrl = promptExampleImageUrl(prompt)

  return (
    <Link
      href={`/prompts/${prompt.slug}`}
      className="group flex h-full flex-col rounded-3xl border-2 border-transparent bg-white p-5 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-primary-line hover:shadow-card-hover"
    >
      {imageUrl && (
        <div className="mb-4 aspect-[16/10] overflow-hidden rounded-2xl bg-surface-soft">
          <img
            src={imageUrl}
            alt={image?.alt || `${prompt.title} 示例图`}
            width={480}
            height={300}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        </div>
      )}
      <h3 className="line-clamp-2 text-base font-extrabold leading-6 group-hover:text-primary-ink">{prompt.title}</h3>
      {prompt.description && <p className="mt-2 line-clamp-2 text-xs leading-5 text-body">{prompt.description}</p>}

      <div className="mt-4 flex flex-wrap gap-1.5">
        {(prompt.model || []).slice(0, 3).map((model) => (
          <Badge key={model} tone="outline">{modelLabels[model] ?? model}</Badge>
        ))}
      </div>

      <div className="mt-auto pt-4 text-xs font-semibold text-body transition group-hover:text-primary-ink">
        查看提示词
        <span aria-hidden="true" className="ml-1 inline-block transition-transform group-hover:translate-x-0.5">
          →
        </span>
      </div>
    </Link>
  )
}
