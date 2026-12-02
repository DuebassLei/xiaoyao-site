import type { Where } from 'payload'

import type { Work } from '@/payload-types'
import { getPayloadClient } from '../payload'
import { published, type ListResult } from './common'

type WorksQuery = {
  kind?: string
  q?: string
  page?: number
  limit?: number
  featured?: boolean
}

export async function getWorks({
  kind,
  q,
  page = 1,
  limit = 12,
  featured,
}: WorksQuery = {}): Promise<ListResult<Work>> {
  const payload = await getPayloadClient()
  const and: Where[] = [published]

  if (kind) and.push({ kind: { equals: kind } })
  if (featured) and.push({ featured: { equals: true } })

  if (q?.trim()) {
    const term = q.trim()
    and.push({
      or: [
        { name: { like: term } },
        { tagline: { like: term } },
        { description: { like: term } },
        { tech: { like: term } },
      ],
    })
  }

  const result = await payload.find({
    collection: 'works',
    where: { and },
    sort: ['sort', '-publishedAt'],
    page,
    limit,
    depth: 2,
  })

  return result as ListResult<Work>
}

export async function getWorkBySlug(slug: string): Promise<Work | null> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'works',
    where: { and: [published, { slug: { equals: slug } }] },
    limit: 1,
    depth: 2,
  })
  return (result.docs[0] as Work | undefined) ?? null
}

export async function getRelatedWorks(excludeId: number, limit = 3): Promise<Work[]> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'works',
    where: { and: [published, { id: { not_equals: excludeId } }] },
    sort: 'sort',
    limit,
    depth: 2,
  })
  return result.docs as Work[]
}

export async function getAllWorkSlugs(): Promise<string[]> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'works',
    where: published,
    limit: 1000,
    depth: 0,
    select: { slug: true },
  })
  return result.docs.map((doc) => doc.slug)
}
