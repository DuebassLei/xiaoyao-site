import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import '../globals.css'

// 首屏渲染前同步主题（localStorage 优先，其次跟随系统），避免暗色用户看到亮色闪烁
const themeInitScript = `(function(){try{var s=localStorage.getItem('theme');var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light'}catch(e){}})()`

// 内容仅后台改动，ISR 5 分钟足够新鲜（后台保存后 Payload 会触发按需刷新由 revalidate 路由兜底）
export const revalidate = 300

export const metadata: Metadata = {
  title: {
    default: '小钥的小站 · AI 工具 / 提示词 / 学习笔记',
    template: '%s · 小钥的小站',
  },
  description: '一个个人学习和分享的小站，记录 AI 工具、提示词和日常学习笔记。',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'),
  alternates: {
    types: {
      'application/rss+xml': [{ url: '/feed.xml', title: '小钥的小站 · 文章笔记 RSS' }],
    },
  },
  openGraph: {
    type: 'website',
    siteName: '小钥的小站',
    title: '小钥的小站 · AI 工具 / 提示词 / 学习笔记',
    description: '一个个人学习和分享的小站，记录 AI 工具、提示词和日常学习笔记。',
    images: ['/logo.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: '小钥的小站 · AI 工具 / 提示词 / 学习笔记',
    description: '一个个人学习和分享的小站，记录 AI 工具、提示词和日常学习笔记。',
    images: ['/logo.png'],
  },
}

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="min-h-screen">
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  )
}
