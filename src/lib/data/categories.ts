import type { Category, Tag } from '@/payload-types'
import { getPayloadClient } from '../payload'

export async function getCategories(): Promise<Category[]> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'categories',
    sort: 'sort',
    limit: 100,
    depth: 0,
  })
  return result.docs
}

export async function getTags(): Promise<Tag[]> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'tags',
    sort: 'name',
    limit: 100,
    depth: 0,
  })
  return result.docs
}
