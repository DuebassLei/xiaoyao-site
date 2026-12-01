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
      className="group flex h-full flex-col rounded-3xl border-2 border-transparent bg-white p-5 shadow-[0_8px_0_0_rgba(38,50,56,0.04)] transition hover:-translate-y-1 hover:border-teal hover:shadow-[0_10px_0_0_rgba(47,158,158,0.12)]"
    >
      <div className="flex items-start gap-3">
        <ToolLogo name={tool.name} logo={tool.logo} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-extrabold group-hover:text-teal-deep">{tool.name}</h3>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted">{tool.tagline}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {tool.pricing && <Badge tone="teal">{pricingLabels[tool.pricing] ?? tool.pricing}</Badge>}
        {tool.region && <Badge tone="cream">{regionLabels[tool.region] ?? tool.region}</Badge>}
        {relationName(tool.category) && <Badge tone="outline">{relationName(tool.category)}</Badge>}
      </div>

      <div className="mt-auto pt-4 text-xs font-semibold text-teal-deep opacity-0 transition group-hover:opacity-100">
        查看详情 →
      </div>
    </Link>
  )
}
