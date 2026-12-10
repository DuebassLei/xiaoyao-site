import type { Metadata } from 'next'

import { StaticPage } from '@/components/StaticPage'

// 内容仅后台改动，ISR 5 分钟足够新鲜（后台保存后 Payload 会触发按需刷新由 revalidate 路由兜底）
export const revalidate = 300
export const metadata: Metadata = { title: '隐私政策' }

export default function PrivacyPage() {
  return <StaticPage slug="privacy" fallbackTitle="隐私政策" />
}
