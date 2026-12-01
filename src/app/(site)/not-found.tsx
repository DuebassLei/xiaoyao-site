import Link from 'next/link'

import { buttonClass } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'

export default function SiteNotFound() {
  return (
    <Container className="py-20 text-center">
      <div className="text-6xl">🐋</div>
      <h1 className="mt-6 text-3xl font-black tracking-tight">这里没有内容</h1>
      <p className="mt-3 text-sm text-muted">页面可能已经被移动，或者链接写错了。</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/" className={buttonClass('primary')}>回到首页</Link>
        <Link href="/tools" className={buttonClass('secondary')}>逛逛工具库</Link>
      </div>
    </Container>
  )
}
