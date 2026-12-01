import type { Metadata } from 'next'

import { StaticPage } from '@/components/StaticPage'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: '关于本站' }

export default function AboutPage() {
  return <StaticPage slug="about" fallbackTitle="关于本站" />
}
