import type { Where } from 'payload'

export type ListResult<T> = {
  docs: T[]
  totalDocs: number
  totalPages: number
  page: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export const published: Where = { status: { equals: 'published' } }

export function mediaUrl(media: unknown): string | null {
  if (!media || typeof media !== 'object') return null
  const url = (media as { url?: string | null }).url
  return url ?? null
}

export function relationName(value: unknown): string {
  if (value && typeof value === 'object' && 'name' in value) {
    return String((value as { name?: string }).name ?? '')
  }
  return ''
}

export function relationSlug(value: unknown): string {
  if (value && typeof value === 'object' && 'slug' in value) {
    return String((value as { slug?: string }).slug ?? '')
  }
  return ''
}
