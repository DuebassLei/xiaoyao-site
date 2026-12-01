import Link from 'next/link'

import { getSiteSettings } from '@/lib/data'
import { Container } from '../ui/Container'
import { MobileMenu } from './MobileMenu'
import { NavLink } from './NavLink'

export async function SiteHeader() {
  const settings = await getSiteSettings()

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-cream/90 backdrop-blur">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <img
            src="/logo.png"
            alt="小钥的小站 Logo"
            width={40}
            height={40}
            className="h-10 w-10 shrink-0 rounded-2xl object-cover"
          />
          <span className="min-w-0">
            <span className="block truncate text-base font-extrabold tracking-tight">{settings.siteName}</span>
            <span className="hidden truncate text-[11px] text-muted sm:block">{settings.tagline}</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="主导航">
          <NavLink href="/">首页</NavLink>
          <NavLink href="/tools">AI 工具</NavLink>
          <NavLink href="/prompts">提示词</NavLink>
          <NavLink href="/articles">文章笔记</NavLink>
          <NavLink href="/about">关于</NavLink>
        </nav>

        <MobileMenu />
      </Container>
    </header>
  )
}
