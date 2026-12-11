import Link from 'next/link'
import React from 'react'
import type { Payload } from 'payload'

type DashboardProps = {
  payload: Payload
  user?: {
    email?: null | string
    name?: null | string
  } | null
}

const stats = [
  { collection: 'articles', href: '/admin/collections/articles', label: '文章笔记' },
  { collection: 'prompts', href: '/admin/collections/prompts', label: '提示词' },
  { collection: 'tools', href: '/admin/collections/tools', label: 'AI 工具' },
  { collection: 'works', href: '/admin/collections/works', label: '作品' },
  { collection: 'resources', href: '/admin/collections/resources', label: '资源' },
] as const

const contentLinks = [
  { description: '学习笔记、教程与工具心得', href: '/admin/collections/articles', label: '文章笔记' },
  { description: '按模型整理的可复制提示词', href: '/admin/collections/prompts', label: '提示词' },
  { description: '收录的 AI 工具与官网链接', href: '/admin/collections/tools', label: 'AI 工具' },
  { description: '作品集与项目展示', href: '/admin/collections/works', label: '作品集' },
  { description: '资源导航条目与分类', href: '/admin/collections/resources', label: '资源导航' },
  { description: '图片上传与封面素材', href: '/admin/collections/media', label: '图片库' },
] as const

const systemLinks = [
  { description: '站点名称、备案号、轮播图等', href: '/admin/globals/site-settings', label: '站点设置' },
  { description: '图床服务与密钥', href: '/admin/globals/studio-settings', label: '创作设置' },
  { description: '公众号推送凭证', href: '/admin/collections/wechat-accounts', label: '公众号账号' },
  { description: '五类内容单条/多条导入导出，zip 打包', href: '/admin/content-transfer', label: '内容导入导出' },
] as const

export async function Dashboard({ payload, user }: DashboardProps) {
  const counts = await Promise.all(
    stats.map(async item => {
      try {
        const result = await payload.count({
          collection: item.collection,
          where: { status: { equals: 'published' } },
        })
        return result.totalDocs
      } catch {
        return null
      }
    }),
  )

  const displayName = user?.name?.trim() || user?.email || '管理员'

  return (
    <div className="xy-dashboard">
      <section className="xy-dashboard__hero">
        <div className="xy-dashboard__hero-copy">
          <p className="xy-dashboard__eyebrow">小钥的小站 · 内容管理</p>
          <h1 className="xy-dashboard__title">欢迎回来，{displayName}</h1>
          <p className="xy-dashboard__subtitle">
            在这里管理文章、提示词、工具与站点配置。内容发布后前台缓存会自动刷新，无需手动操作。
          </p>
        </div>
        <div className="xy-dashboard__hero-actions">
          <Link className="xy-btn xy-btn--primary" href="/admin/collections/articles/create">
            写一篇新文章
          </Link>
          <Link className="xy-btn" href="/admin/collections/prompts/create">
            新增提示词
          </Link>
          <Link className="xy-btn xy-btn--ghost" href="/" target="_blank" rel="noreferrer">
            查看前台 ↗
          </Link>
        </div>
      </section>

      <section aria-label="内容统计" className="xy-dashboard__stats">
        {stats.map((item, index) => (
          <Link className="xy-stat" href={item.href} key={item.collection}>
            <span className="xy-stat__label">{item.label}</span>
            <strong className="xy-stat__value">{counts[index] ?? '—'}</strong>
            <span className="xy-stat__hint">已发布</span>
          </Link>
        ))}
      </section>

      <section className="xy-dashboard__section">
        <div className="xy-dashboard__section-head">
          <h2>内容管理</h2>
          <Link className="xy-dashboard__more" href="/admin/collections/articles">
            进入文章列表 →
          </Link>
        </div>
        <div className="xy-links">
          {contentLinks.map(link => (
            <Link className="xy-link-card" href={link.href} key={link.href}>
              <span className="xy-link-card__title">{link.label}</span>
              <span className="xy-link-card__desc">{link.description}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="xy-dashboard__section">
        <div className="xy-dashboard__section-head">
          <h2>系统配置</h2>
          <Link className="xy-dashboard__more" href="/studio" target="_blank" rel="noreferrer">
            打开创作工作台 ↗
          </Link>
        </div>
        <div className="xy-links">
          {systemLinks.map(link => (
            <Link className="xy-link-card" href={link.href} key={link.href}>
              <span className="xy-link-card__title">{link.label}</span>
              <span className="xy-link-card__desc">{link.description}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
