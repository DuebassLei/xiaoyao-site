import type { Where } from 'payload'

import type { Resource, ResourceCategory } from '@/payload-types'
import { getPayloadClient } from '../payload'
import { published, type ListResult } from './common'

export type ResourceCategoryWithChildren = ResourceCategory & { children: ResourceCategory[] }

export type ResourceNavGroup = {
  name: string
  slug: string
  icon: string
  items: { title: string; slug: string; host: string }[]
}

type ResourcesQuery = {
  category?: string
  q?: string
  page?: number
  limit?: number
  featured?: boolean
}

function relationId(value: unknown): number | null {
  if (typeof value === 'number') return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    return typeof id === 'number' ? id : null
  }
  return null
}

export function resourceHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '')
  } catch {
    return url
  }
}

export async function getResourceCategories(): Promise<ResourceCategory[]> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'resource-categories',
    where: published,
    sort: ['sort', 'name'],
    limit: 200,
    depth: 0,
  })
  return result.docs as ResourceCategory[]
}

export async function getResourceCategoryTree(): Promise<ResourceCategoryWithChildren[]> {
  const all = await getResourceCategories()
  const roots = all.filter((item) => !item.parent)
  return roots.map((root) => ({
    ...root,
    children: all.filter((item) => relationId(item.parent) === root.id),
  }))
}

export async function getResources({
  category,
  q,
  page = 1,
  limit = 24,
  featured,
}: ResourcesQuery = {}): Promise<ListResult<Resource>> {
  const payload = await getPayloadClient()
  const and: Where[] = [published]

  if (category) {
    const categoryResult = await payload.find({
      collection: 'resource-categories',
      where: { and: [published, { slug: { equals: category } }] },
      limit: 1,
      depth: 0,
    })
    const current = categoryResult.docs[0]
    if (!current) {
      return { docs: [], totalDocs: 0, totalPages: 0, page, hasNextPage: false, hasPrevPage: false }
    }
    const childResult = await payload.find({
      collection: 'resource-categories',
      where: { and: [published, { parent: { equals: current.id } }] },
      limit: 100,
      depth: 0,
    })
    and.push({ category: { in: [current.id, ...childResult.docs.map((doc) => doc.id)] } })
  }

  if (featured) and.push({ featured: { equals: true } })

  if (q?.trim()) {
    const term = q.trim()
    and.push({ or: [{ title: { like: term } }, { description: { like: term } }] })
  }

  const result = await payload.find({
    collection: 'resources',
    where: { and },
    sort: ['sort', 'title'],
    page,
    limit,
    depth: 1,
  })

  return result as ListResult<Resource>
}

export async function getResourceBySlug(slug: string): Promise<Resource | null> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'resources',
    where: { and: [published, { slug: { equals: slug } }] },
    limit: 1,
    depth: 1,
  })
  return (result.docs[0] as Resource | undefined) ?? null
}

export async function getRelatedResources(
  categoryId: number,
  excludeId: number,
  limit = 4,
): Promise<Resource[]> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'resources',
    where: {
      and: [published, { category: { equals: categoryId } }, { id: { not_equals: excludeId } }],
    },
    sort: ['sort', 'title'],
    limit,
    depth: 0,
  })
  return result.docs as Resource[]
}

export async function getAllResourceSlugs(): Promise<string[]> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'resources',
    where: published,
    limit: 1000,
    depth: 0,
    select: { slug: true },
  })
  return result.docs.map((doc) => doc.slug)
}

export async function getResourceNavGroups(limitPerCategory = 4): Promise<ResourceNavGroup[]> {
  const payload = await getPayloadClient()
  const [categories, resources] = await Promise.all([
    getResourceCategoryTree(),
    payload.find({
      collection: 'resources',
      where: published,
      sort: ['sort', 'title'],
      limit: 300,
      depth: 0,
    }),
  ])
  const docs = resources.docs as Resource[]

  return categories
    .map((root) => {
      const ids = new Set([root.id, ...root.children.map((child) => child.id)])
      const items = docs
        .filter((item) => {
          const id = relationId(item.category)
          return id !== null && ids.has(id)
        })
        .slice(0, limitPerCategory)
        .map((item) => ({ title: item.title, slug: item.slug, host: resourceHost(item.url) }))
      return { name: root.name, slug: root.slug, icon: root.icon || '🔗', items }
    })
    .filter((group) => group.items.length > 0)
}
