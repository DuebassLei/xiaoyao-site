import Link from 'next/link'

import type { Tool } from '@/payload-types'
import { pricingLabels, regionLabels } from '@/lib/format'
import { relationName } from '@/lib/data'
import { Badge } from '../ui/Badge'
import { ToolLogo } from './ToolLogo'

export function ToolCard({ tool }: { tool: Tool }) {
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="group flex h-full flex-col rounded-3xl border-2 border-transparent bg-white p-5 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-primary-line hover:shadow-card-hover"
    >
      <div className="flex items-start gap-3">
        <ToolLogo name={tool.name} logo={tool.logo} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-extrabold group-hover:text-primary-ink">{tool.name}</h3>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-body">{tool.tagline}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {tool.pricing && <Badge tone="teal">{pricingLabels[tool.pricing] ?? tool.pricing}</Badge>}
        {tool.region && <Badge tone="cream">{regionLabels[tool.region] ?? tool.region}</Badge>}
        {relationName(tool.category) && <Badge tone="outline">{relationName(tool.category)}</Badge>}
      </div>

      <div className="mt-auto pt-4 text-xs font-semibold text-body transition group-hover:text-primary-ink">
        查看详情
        <span aria-hidden="true" className="ml-1 inline-block transition-transform group-hover:translate-x-0.5">
          →
        </span>
      </div>
    </Link>
  )
}
