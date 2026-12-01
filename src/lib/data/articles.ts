import type { Where } from 'payload'

import type { Article } from '@/payload-types'
import { getPayloadClient } from '../payload'
import { published, type ListResult } from './common'

type ArticlesQuery = {
  q?: string
  page?: number
  limit?: number
  featured?: boolean
  tag?: string
}

export async function getArticles({
  q,
  page = 1,
  limit = 9,
  featured,
  tag,
}: ArticlesQuery = {}): Promise<ListResult<Article>> {
  const payload = await getPayloadClient()
  const and: Where[] = [published]

  if (featured) and.push({ featured: { equals: true } })

  if (tag) {
    const tagDoc = await payload.find({
      collection: 'tags',
      where: { slug: { equals: tag } },
      limit: 1,
      depth: 0,
    })
    if (tagDoc.docs[0]) and.push({ tags: { in: [tagDoc.docs[0].id] } })
  }

  if (q?.trim()) {
    const term = q.trim()
    and.push({
      or: [
        { title: { like: term } },
        { excerpt: { like: term } },
        { content: { like: term } },
      ],
    })
  }

  const result = await payload.find({
    collection: 'articles',
    where: { and },
    sort: ['-publishedAt', '-createdAt'],
    page,
    limit,
    depth: 2,
  })
  return result as ListResult<Article>
}

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'articles',
    where: { and: [published, { slug: { equals: slug } }] },
    limit: 1,
    depth: 2,
  })
  return (result.docs[0] as Article | undefined) ?? null
}

export async function getAllArticleSlugs(): Promise<string[]> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'articles',
    where: published,
    limit: 1000,
    depth: 0,
    select: { slug: true },
  })
  return result.docs.map((doc) => doc.slug)
}
