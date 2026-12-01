import Link from 'next/link'

import { getSiteSettings } from '@/lib/data'
import { Container } from '../ui/Container'

export async function SiteFooter() {
  const settings = await getSiteSettings()
  const year = new Date().getFullYear()

  return (
    <footer className="mt-20 border-t border-line bg-white/60">
      <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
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
      </Container>

      <div className="border-t border-line py-5">
        <Container className="flex flex-col items-center justify-between gap-3 text-center text-xs text-muted sm:flex-row sm:text-left">
          <p>© {year} {settings.siteName}. 保留所有权利。</p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            {settings.icp && (
              <a href="https://beian.miit.gov.cn" target="_blank" rel="noreferrer" className="hover:text-primary-ink">
                {settings.icp}
              </a>
            )}
            {settings.policeRecord && (
              <a href="https://beian.mps.gov.cn" target="_blank" rel="noreferrer" className="hover:text-primary-ink">
                {settings.policeRecord}
              </a>
            )}
          </div>
        </Container>
      </div>
    </footer>
  )
}
