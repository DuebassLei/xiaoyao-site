import Link from 'next/link'

import { getResourceNavGroups, getSiteSettings } from '@/lib/data'
import { Container } from '../ui/Container'
import { MobileMenu } from './MobileMenu'
import { NavLink } from './NavLink'
import { ResourcesMenu } from './ResourcesMenu'
import { ThemeToggle } from './ThemeToggle'
import { UserMenu } from './UserMenu'
import { WeChatQrButton } from './WeChatQrButton'

function safeHttpUrl(value?: string | null) {
  if (!value) return null
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol)) return null
    return url.toString()
  } catch {
    return null
  }
}

export async function SiteHeader() {
  const [settings, resourceGroups] = await Promise.all([getSiteSettings(), getResourceNavGroups()])
  const githubUrl = safeHttpUrl(settings.githubUrl)
  const qrImage = settings.qrImage && typeof settings.qrImage === 'object' ? settings.qrImage : null
  const qrUrl = qrImage?.url

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/85 backdrop-blur">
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
            <span className="hidden truncate text-xs text-muted sm:block">{settings.tagline}</span>
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <nav className="hidden items-center gap-1 md:flex" aria-label="主导航">
            <NavLink href="/">首页</NavLink>
            <NavLink href="/tools">AI 工具</NavLink>
            <ResourcesMenu groups={resourceGroups} />
            <NavLink href="/prompts">提示词</NavLink>
            <NavLink href="/articles">文章笔记</NavLink>
            <NavLink href="/studio">写作排版</NavLink>
            <NavLink href="/works">作品集</NavLink>
            <NavLink href="/about">关于</NavLink>
          </nav>

          {qrUrl && <WeChatQrButton qrUrl={qrUrl} qrName={settings.qrName} />}

          {githubUrl && (
            <a
              href={githubUrl}
              target="_blank"
              rel="noreferrer noopener"
              aria-label="访问我的 GitHub 主页（新窗口打开）"
              title="GitHub"
              className="hidden h-10 w-10 items-center justify-center rounded-full border-2 border-line bg-white text-body transition hover:border-primary hover:text-primary-ink lg:flex"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
              </svg>
            </a>
          )}

          <ThemeToggle />

          <UserMenu />

          <MobileMenu resourceGroups={resourceGroups} />
        </div>
      </Container>
    </header>
  )
}
