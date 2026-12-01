import type { Metadata } from 'next'

import { StaticPage } from '@/components/StaticPage'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: '免责声明' }

export default function DisclaimerPage() {
  return <StaticPage slug="disclaimer" fallbackTitle="免责声明" />
}
