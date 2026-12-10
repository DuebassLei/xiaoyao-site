import type { Metadata } from 'next'
import Link from 'next/link'

import { Markdown } from '@/components/Markdown'
import { buttonClass } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { getArticles, getPageBySlug, getPrompts, getSiteSettings, getTools, getWorks } from '@/lib/data'
import { formatDate } from '@/lib/format'

// 内容仅后台改动，ISR 5 分钟足够新鲜（后台保存后 Payload 会触发按需刷新由 revalidate 路由兜底）
export const revalidate = 300
export const metadata: Metadata = { title: '关于本站' }

export default async function AboutPage() {
  const [settings, page, toolCount, promptCount, articleCount, workCount] = await Promise.all([
    getSiteSettings(),
    getPageBySlug('about'),
    getTools({ limit: 1 }),
    getPrompts({ limit: 1 }),
    getArticles({ limit: 1 }),
    getWorks({ limit: 1 }),
  ])

  const qrImage = settings.qrImage && typeof settings.qrImage === 'object' ? settings.qrImage : null
  const qrUrl = qrImage?.url
  const qrAlt = settings.qrName || qrImage?.alt || '站点二维码'

  const stats = [
    { label: '收录工具', value: toolCount.totalDocs, href: '/tools' },
    { label: '提示词', value: promptCount.totalDocs, href: '/prompts' },
    { label: '文章笔记', value: articleCount.totalDocs, href: '/articles' },
    { label: '作品', value: workCount.totalDocs, href: '/works' },
  ]

  return (
    <Container className="py-10 sm:py-14">
      <div className="mx-auto max-w-3xl">
        {/* 站点介绍 */}
        <section className="relative overflow-hidden rounded-[2rem] border border-line bg-[linear-gradient(180deg,#f8fbff_0%,#eaf2ff_100%)] p-6 shadow-card dark:bg-[linear-gradient(180deg,#0c1526_0%,#121f3a_100%)] sm:p-9">
          <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-2xl" />
          <div className="relative flex items-center gap-4">
            <img
              src="/logo.png"
              alt={`${settings.siteName} Logo`}
              width={64}
              height={64}
              className="h-16 w-16 rounded-2xl border-2 border-white object-cover shadow-card"
            />
            <div>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">关于{settings.siteName}</h1>
              <p className="mt-1.5 text-sm text-body">{settings.tagline}</p>
            </div>
          </div>
          <p className="relative mt-5 text-sm leading-7 text-body sm:text-base">
            {settings.description || '记录 AI 工具、提示词和日常学习笔记。不追热点，只留下真正用得上的东西。'}
          </p>
          <p className="relative mt-3 text-xs font-medium text-body">
            个人学习与分享 · 非商业站点 · 无注册 / 无评论 / 无广告
          </p>
        </section>

        {/* 内容统计 */}
        <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((stat) => (
            <Link
              key={stat.label}
              href={stat.href}
              className="rounded-2xl border-2 border-transparent bg-white p-4 text-center shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-primary-line hover:shadow-card-hover"
            >
              <div className="text-2xl font-black text-primary-ink">{stat.value}</div>
              <div className="mt-1 text-xs font-semibold text-body">{stat.label}</div>
            </Link>
          ))}
        </section>

        {/* CMS 正文 */}
        <section className="mt-8 rounded-[2rem] border border-line bg-white p-6 shadow-card sm:p-9">
          {page ? (
            <>
              <Markdown content={page.content} />
              <p className="mt-6 text-xs text-muted">更新于 {formatDate(page.updatedAt)}</p>
            </>
          ) : (
            <div className="text-sm leading-7 text-body">
              <h2 className="text-xl font-extrabold tracking-tight text-ink">这是一个什么样的小站？</h2>
              <p className="mt-3">
                这里是我的个人学习记录：收集 AI 工具、整理提示词、写一点使用心得。所有内容只读展示，没有注册、没有评论、没有广告，也不提供任何账号或代充服务。
              </p>
              <p className="mt-3">
                内容持续更新中，站长可以在后台的「页面」集合里编辑本页正文（slug 为 about），替换这段默认文案。
              </p>
            </div>
          )}
        </section>

        {/* 联系方式 */}
        <section className="mt-8 rounded-[2rem] border border-line bg-white p-6 shadow-card sm:p-9">
          <h2 className="text-xl font-extrabold tracking-tight">联系我</h2>
          <p className="mt-2 text-sm text-body">内容纠错、工具推荐或版权问题，欢迎通过以下方式联系。</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="flex flex-col gap-3 text-sm">
              {settings.contactEmail && (
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="inline-flex items-center gap-2 font-semibold text-primary-ink hover:underline"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5Z" />
                    <path d="m4 7 8 6 8-6" />
                  </svg>
                  {settings.contactEmail}
                </a>
              )}
              {settings.githubUrl && (
                <a
                  href={settings.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 font-semibold text-primary-ink hover:underline"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                    <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.9-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.56 9.56 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.85-2.34 4.7-4.57 4.94.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
                  </svg>
                  GitHub 主页
                </a>
              )}
              {!settings.contactEmail && !settings.githubUrl && (
                <p className="text-body">站长暂未公开联系方式，可在后台「站点设置」中补充邮箱或 GitHub 主页。</p>
              )}
              <Link href="/disclaimer" className={buttonClass('secondary', 'mt-1 w-fit')}>免责声明</Link>
            </div>
            {qrUrl && (
              <div className="flex flex-col items-center text-center">
                <div className="inline-flex rounded-2xl border border-line bg-white p-2.5 shadow-card">
                  <img
                    src={qrUrl}
                    alt={qrAlt}
                    width={112}
                    height={112}
                    loading="lazy"
                    className="h-28 w-28 rounded-xl object-contain"
                  />
                </div>
                <p className="mt-2.5 text-xs font-bold">{settings.qrName || '联系方式'}</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </Container>
  )
}
