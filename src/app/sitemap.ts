import type { MetadataRoute } from 'next'

import { getAllArticleSlugs, getAllPromptSlugs, getAllToolSlugs, getAllWorkSlugs } from '@/lib/data'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
  const [tools, articles, prompts, works] = await Promise.all([
    getAllToolSlugs(),
    getAllArticleSlugs(),
    getAllPromptSlugs(),
    getAllWorkSlugs(),
  ])

  const staticRoutes = ['', '/tools', '/articles', '/prompts', '/works', '/about', '/privacy', '/disclaimer']

  return [
    ...staticRoutes.map((path) => ({
      url: `${base}${path}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: path === '' ? 1 : 0.8,
    })),
    ...tools.map((slug) => ({
      url: `${base}/tools/${slug}`,
      lastModified: new Date(),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
    ...articles.map((slug) => ({
      url: `${base}/articles/${slug}`,
      lastModified: new Date(),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
    ...prompts.map((slug) => ({
      url: `${base}/prompts/${slug}`,
      lastModified: new Date(),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
    ...works.map((slug) => ({
      url: `${base}/works/${slug}`,
      lastModified: new Date(),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ]
}
