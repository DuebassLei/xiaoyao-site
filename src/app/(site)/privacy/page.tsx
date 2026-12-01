import type { Metadata } from 'next'

import { StaticPage } from '@/components/StaticPage'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: '隐私政策' }

export default function PrivacyPage() {
  return <StaticPage slug="privacy" fallbackTitle="隐私政策" />
}
