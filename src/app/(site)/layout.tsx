import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import '../globals.css'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: {
    default: '小钥的小站 · AI 工具 / 提示词 / 学习笔记',
    template: '%s · 小钥的小站',
  },
  description: '一个个人学习和分享的小站，记录 AI 工具、提示词和日常学习笔记。',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'),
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
    <html lang="zh-CN">
      <body className="min-h-screen">
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  )
}
