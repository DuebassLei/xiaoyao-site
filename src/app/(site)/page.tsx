import Link from 'next/link'

import { ArticleCard } from '@/components/articles/ArticleCard'
import { PromptCard } from '@/components/prompts/PromptCard'
import { ToolCard } from '@/components/tools/ToolCard'
import { WorkCard } from '@/components/works/WorkCard'
import { buttonClass } from '@/components/ui/Button'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { Container } from '@/components/ui/Container'
import { SearchInput } from '@/components/ui/SearchInput'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { getArticles, getCategories, getPrompts, getSiteSettings, getTools, getWorks } from '@/lib/data'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const [settings, categories, featuredTools, latestArticles, latestPrompts, works] = await Promise.all([
    getSiteSettings(),
    getCategories(),
    getTools({ featured: true, limit: 8 }),
    getArticles({ limit: 3 }),
    getPrompts({ limit: 3 }),
    getWorks({ limit: 3 }),
  ])

  return (
    <>
      <section className="relative overflow-hidden border-b border-line bg-[linear-gradient(180deg,#f8fbff_0%,#eaf2ff_100%)] dark:bg-[linear-gradient(180deg,#0c1526_0%,#121f3a_100%)]">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-primary/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-white/70 blur-2xl" />
        <Container className="relative grid items-center gap-10 py-14 lg:grid-cols-[1.15fr_0.85fr] lg:py-20">
          <div>
            <h1 className="max-w-2xl text-4xl font-black leading-[1.15] tracking-tight sm:text-5xl">
              把好用的 AI 工具，
              <br />
              收进一个安静的小站。
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-body sm:text-base">
              {settings.description || '记录 AI 工具、提示词和日常学习笔记。不追热点，只留下真正用得上的东西。'}
            </p>

            <div className="mt-7 max-w-xl">
              <SearchInput action="/search" placeholder="搜索 AI 工具、提示词或文章" />
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              {categories.slice(0, 6).map((category) => (
                <Link
                  key={category.id}
                  href={`/tools?category=${category.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/80 px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-primary hover:text-primary-ink"
                >
                  <CategoryIcon slug={category.slug} className="h-4 w-4 text-primary-ink" />
                  {category.name}
                </Link>
              ))}
            </div>

            <p className="mt-5 text-xs font-medium text-body">
              个人学习与分享 · 非商业站点 · 无注册 / 无评论 / 无广告
            </p>
          </div>

          <div className="relative mx-auto hidden max-w-sm lg:block">
            <div className="absolute inset-0 rotate-3 rounded-[3rem] bg-white/60" />
            <img
              src="/logo.png"
              alt="小钥的小站 Logo"
              width={512}
              height={512}
              className="relative w-full rounded-[3rem] border-4 border-white object-cover shadow-[0_20px_60px_rgba(37,99,235,0.18)]"
            />
            <div className="absolute -bottom-5 -left-8 flex items-center gap-1.5 rounded-2xl border-2 border-line bg-white px-4 py-3 text-xs font-bold shadow-lg">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-primary-ink" fill="currentColor" aria-hidden="true">
                <path d="M12 2.5 14 9l6.5 2-6.5 2-2 6.5-2-6.5L3.5 11 10 9Z" />
              </svg>
              AI 工具 · 提示词 · 笔记
            </div>
          </div>
        </Container>
      </section>

      <Container className="py-14">
        <SectionHeader title="按分类逛逛" subtitle="先从你最需要的场景开始" href="/tools" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/tools?category=${category.slug}`}
              className="group rounded-2xl border-2 border-transparent bg-white p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-primary-line hover:shadow-card-hover"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-primary-ink transition group-hover:bg-primary group-hover:text-on-primary">
                <CategoryIcon slug={category.slug} className="h-5 w-5" />
              </span>
              <div className="mt-3 text-sm font-extrabold group-hover:text-primary-ink">{category.name}</div>
              <div className="mt-1 line-clamp-2 min-h-10 text-xs leading-5 text-body">{category.description}</div>
            </Link>
          ))}
        </div>
      </Container>

      <Container className="pb-14">
        <SectionHeader title="精选工具" subtitle="我实际用过、觉得值得留下的工具" href="/tools" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featuredTools.docs.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </Container>

      <div className="bg-white/50 py-14">
        <Container>
          <SectionHeader title="最近写的笔记" subtitle="学习过程里的记录和踩坑" href="/articles" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {latestArticles.docs.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        </Container>
      </div>

      <Container className="py-14">
        <SectionHeader title="好用的提示词" subtitle="复制就能用，按自己的任务再改一改" href="/prompts" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {latestPrompts.docs.map((prompt) => (
            <PromptCard key={prompt.id} prompt={prompt} />
          ))}
        </div>
      </Container>

      {works.docs.length > 0 && (
        <div className="bg-white/50 py-14">
          <Container>
            <SectionHeader title="我做的东西" subtitle="自己动手做的网站和小项目，点进去能直接看效果" href="/works" />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {works.docs.map((work) => (
                <WorkCard key={work.id} work={work} />
              ))}
            </div>
          </Container>
        </div>
      )}

      <Container className="pb-20">
        <div className="relative overflow-hidden rounded-[2rem] border border-primary-line bg-primary-soft px-6 py-10 sm:px-10">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/40 blur-2xl" />
          <div className="relative max-w-2xl">
            <h2 className="text-2xl font-black tracking-tight">这是一个什么样的小站？</h2>
            <p className="mt-3 text-sm leading-7 text-body">
              这里是我的个人学习记录：收集 AI 工具、整理提示词、写一点使用心得。没有注册、没有评论、没有广告，也不提供任何账号或代充服务。
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/about" className={buttonClass('primary')}>关于本站</Link>
              <Link href="/disclaimer" className={buttonClass('ghost')}>免责声明</Link>
            </div>
          </div>
        </div>
      </Container>
    </>
  )
}
