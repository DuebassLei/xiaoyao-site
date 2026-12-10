import Link from 'next/link'

import { getSiteSettings } from '@/lib/data'
import { Container } from '../ui/Container'

export async function SiteFooter() {
  const settings = await getSiteSettings()
  const year = new Date().getFullYear()
  const qrImage = settings.qrImage && typeof settings.qrImage === 'object' ? settings.qrImage : null
  const qrUrl = qrImage?.url
  const qrAlt = settings.qrName || qrImage?.alt || '站点二维码'

  return (
    <footer className="mt-20 border-t border-line bg-white/60">
      <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-5">
        <div className="sm:col-span-2">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="小钥的小站 Logo"
              width={40}
              height={40}
              className="h-10 w-10 rounded-2xl object-cover"
            />
            <span className="text-base font-extrabold">{settings.siteName}</span>
          </div>
          <p className="mt-4 max-w-md text-sm leading-7 text-body">{settings.description || settings.tagline}</p>
          <p className="mt-3 text-xs text-body">{settings.footerText || '个人学习与分享，非商业站点'}</p>
        </div>

        <div>
          <h3 className="text-sm font-bold">逛逛</h3>
          <div className="mt-4 flex flex-col gap-2 text-sm text-body">
            <Link href="/tools" className="hover:text-primary-ink">AI 工具</Link>
            <Link href="/prompts" className="hover:text-primary-ink">提示词</Link>
            <Link href="/articles" className="hover:text-primary-ink">文章笔记</Link>
            <Link href="/works" className="hover:text-primary-ink">作品集</Link>
            <Link href="/search" className="hover:text-primary-ink">搜索</Link>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold">关于</h3>
          <div className="mt-4 flex flex-col gap-2 text-sm text-body">
            <Link href="/about" className="hover:text-primary-ink">关于本站</Link>
            <Link href="/privacy" className="hover:text-primary-ink">隐私政策</Link>
            <Link href="/disclaimer" className="hover:text-primary-ink">免责声明</Link>
            {settings.contactEmail && (
              <a href={`mailto:${settings.contactEmail}`} className="hover:text-primary-ink">
                {settings.contactEmail}
              </a>
            )}
          </div>
        </div>

        {qrUrl && (
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex rounded-2xl border border-line bg-white p-2.5 shadow-card">
              <img
                src={qrUrl}
                alt={qrAlt}
                width={128}
                height={128}
                loading="lazy"
                className="h-32 w-32 rounded-xl object-contain"
              />
            </div>
            <p className="mt-3 text-sm font-bold">{settings.qrName || '二维码'}</p>
          </div>
        )}
      </Container>

      <div className="border-t border-line bg-primary-soft/40">
        <Container className="flex flex-col items-center gap-4 py-6 text-xs text-muted lg:flex-row lg:justify-between">
          <p className="flex items-center gap-2">
            <img src="/logo.png" alt="" width={20} height={20} className="h-5 w-5 rounded-md object-cover" />
            <span>
              © {year} {settings.siteName} · 保留所有权利
            </span>
          </p>

          <nav className="flex items-center gap-x-1 gap-y-2">
            {[
              { href: '/about', label: '关于本站' },
              { href: '/privacy', label: '隐私政策' },
              { href: '/disclaimer', label: '免责声明' },
            ].map((item, index) => (
              <span key={item.href} className="flex items-center">
                {index > 0 && <span className="mx-1.5 text-line" aria-hidden>|</span>}
                <Link href={item.href} className="transition-colors hover:text-primary-ink">
                  {item.label}
                </Link>
              </span>
            ))}
          </nav>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            {settings.icp && (
              <a
                href="https://beian.miit.gov.cn"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 text-primary-ink/70 transition-colors hover:text-primary-ink"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4" />
                </svg>
                {settings.icp}
              </a>
            )}
            {settings.policeRecord && (
              <a
                href="https://beian.mps.gov.cn"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 text-primary-ink/70 transition-colors hover:text-primary-ink"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" />
                  <circle cx="12" cy="10" r="2" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 11.8L9.5 15h5l-1-3.2" />
                </svg>
                {settings.policeRecord}
              </a>
            )}
          </div>
        </Container>
      </div>
    </footer>
  )
}
