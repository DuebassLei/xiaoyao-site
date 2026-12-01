import type { Where } from 'payload'

import type { Tool } from '@/payload-types'
import { getPayloadClient } from '../payload'
import { published, type ListResult } from './common'

type ToolsQuery = {
  category?: string
  q?: string
  page?: number
  limit?: number
  featured?: boolean
}

export async function getTools({
  category,
  q,
  page = 1,
  limit = 12,
  featured,
}: ToolsQuery = {}): Promise<ListResult<Tool>> {
  const payload = await getPayloadClient()
  const and: Where[] = [published]

  if (category) {
    const categoryDoc = await payload.find({
      collection: 'categories',
      where: { slug: { equals: category } },
      limit: 1,
      depth: 0,
    })
    if (!categoryDoc.docs[0]) {
      return { docs: [], totalDocs: 0, totalPages: 0, page, hasNextPage: false, hasPrevPage: false }
    }
    and.push({ category: { equals: categoryDoc.docs[0].id } })
  }

  if (featured) and.push({ featured: { equals: true } })

  if (q?.trim()) {
    const term = q.trim()
    and.push({
      or: [
        { name: { like: term } },
        { tagline: { like: term } },
        { description: { like: term } },
      ],
    })
  }

  const result = await payload.find({
    collection: 'tools',
    where: { and },
    sort: ['sort', 'name'],
    page,
    limit,
    depth: 2,
  })

  return result as ListResult<Tool>
}

export async function getToolBySlug(slug: string): Promise<Tool | null> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'tools',
    where: { and: [published, { slug: { equals: slug } }] },
    limit: 1,
    depth: 2,
  })
  return (result.docs[0] as Tool | undefined) ?? null
}

export async function getRelatedTools(categoryId: number, excludeId: number, limit = 3): Promise<Tool[]> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'tools',
    where: {
      and: [
        published,
        { category: { equals: categoryId } },
        { id: { not_equals: excludeId } },
      ],
    },
    sort: 'sort',
    limit,
    depth: 1,
  })
  return result.docs as Tool[]
}

export async function getAllToolSlugs(): Promise<string[]> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'tools',
    where: published,
    limit: 1000,
    depth: 0,
    select: { slug: true },
  })
  return result.docs.map((doc) => doc.slug)
}
