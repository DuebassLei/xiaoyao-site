import type { Where } from 'payload'

import type { Prompt } from '@/payload-types'
import { getPayloadClient } from '../payload'
import { published, type ListResult } from './common'

type PromptsQuery = {
  q?: string
  page?: number
  limit?: number
  tag?: string
}

export async function getPrompts({ q, page = 1, limit = 12, tag }: PromptsQuery = {}): Promise<ListResult<Prompt>> {
  const payload = await getPayloadClient()
  const and: Where[] = [published]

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
        { description: { like: term } },
        { prompt: { like: term } },
      ],
    })
  }

  const result = await payload.find({
    collection: 'prompts',
    where: { and },
    sort: ['sort', '-publishedAt'],
    page,
    limit,
    depth: 2,
  })
  return result as ListResult<Prompt>
}

export async function getPromptBySlug(slug: string): Promise<Prompt | null> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'prompts',
    where: { and: [published, { slug: { equals: slug } }] },
    limit: 1,
    depth: 2,
  })
  return (result.docs[0] as Prompt | undefined) ?? null
}

export async function getAllPromptSlugs(): Promise<string[]> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'prompts',
    where: published,
    limit: 1000,
    depth: 0,
    select: { slug: true },
  })
  return result.docs.map((doc) => doc.slug)
}
