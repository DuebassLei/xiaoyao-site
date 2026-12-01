import type { Page } from '@/payload-types'
import { getPayloadClient } from '../payload'
import { published } from './common'

export async function getPageBySlug(slug: string): Promise<Page | null> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'pages',
    where: { and: [published, { slug: { equals: slug } }] },
    limit: 1,
    depth: 1,
  })
  return (result.docs[0] as Page | undefined) ?? null
}
