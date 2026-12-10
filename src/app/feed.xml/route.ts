// RSS 2.0 订阅源：输出最新 20 篇已发布文章。
// 内容站的基础引流能力，供 RSS 阅读器和搜索引擎订阅。
import { getArticles } from '@/lib/data'

export const revalidate = 300

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export async function GET(request: Request) {
  const base = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
  const { docs } = await getArticles({ limit: 20 })

  const items = docs
    .map(article => {
      // 外链文章跳公众号原文，站内文章用详情页
      const link = article.externalUrl || `${base}/articles/${article.slug}`
      const pubDate = article.publishedAt || article.createdAt
      const description = article.excerpt || ''
      return `    <item>
      <title>${escapeXml(article.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="${article.externalUrl ? 'true' : 'false'}">${escapeXml(link)}</guid>
      <pubDate>${new Date(pubDate).toUTCString()}</pubDate>
      ${description ? `<description>${escapeXml(description)}</description>` : ''}
    </item>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>小钥的小站 · 文章笔记</title>
    <link>${base}</link>
    <atom:link href="${base}/feed.xml" rel="self" type="application/rss+xml" />
    <description>记录 AI 工具、提示词和日常学习笔记</description>
    <language>zh-CN</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    },
  })
}
