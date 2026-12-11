# 小钥的小站 · 工程契约

本文件是多个 Agent / 多人协作时的唯一接口约定。修改契约要先改这里，再改代码。

## 1. 冻结的技术基线

| 项 | 版本 / 选择 |
|---|---|
| Node.js | 24.22.3+ |
| Next.js | 16.4.6（App Router） |
| React | 19.3.1 |
| Payload CMS | 3.94.2 |
| import-export 插件 | 3.94.2（官方，与 Payload 同版本） |
| 数据库 | SQLite（`@payloadcms/db-sqlite`） |
| 样式 | Tailwind CSS 4 |
| 部署 | Docker Compose + Caddy |
| 后台路径 | `/admin` |
| 语言 | 简体中文 |

不要擅自升级 Next / Payload 大版本。

## 2. 文件所有权

| 文件 / 目录 | Owner |
|---|---|
| `package.json`、`package-lock.json` | Foundation |
| `next.config.mjs`、`tsconfig.json`、`postcss.config.mjs` | Foundation |
| `Dockerfile`、`docker-compose.yml`、`Caddyfile`、`.env.example` | Foundation |
| `src/payload.config.ts` | CMS/Data |
| `src/collections/**`、`src/globals/**` | CMS/Data |
| `src/lib/data/**`、`src/lib/payload.ts` | CMS/Data |
| `src/seed.ts`、`src/payload-types.ts` | CMS/Data |
| `src/app/(payload)/**` | CMS/Data |
| `src/app/globals.css` | Design |
| `src/components/ui/**`、`src/components/layout/**` | Design |
| `src/app/(site)/layout.tsx` | Design |
| `src/app/(site)/page.tsx`、`tools/**`、`categories/**`、`search/**` | Tools 页面 |
| `src/components/tools/**`、`src/components/home/**` | Tools 页面 |
| `src/app/(site)/articles/**`、`prompts/**`、`about/**`、`privacy/**`、`disclaimer/**` | Content 页面 |
| `src/components/articles/**`、`src/components/prompts/**` | Content 页面 |
| `src/app/sitemap.ts`、`src/app/robots.ts` | Content 页面 |
| `tests/**`、`scripts/qa/**`、`docs/qa/**` | QA |
| `docs/**` | Orchestrator |

规则：

1. 一个文件同一时间只有一个 Owner。
2. 需要改别人的文件，先提给 Orchestrator。
3. `src/payload-types.ts` 是生成文件，页面只能 import，不能手改。
4. 新增依赖统一走 Foundation。
5. `src/app/(site)/layout.tsx` 只由 Design 修改。

## 3. 内容模型

```text
users          管理员：email, password, name, role(admin/editor)
media          图片：alt, caption, url, sizes
categories     分类：name, slug, emoji, description, sort
tags           标签：name, slug
tools          工具：name, slug, tagline, description, logo, website,
               category, tags, pricing, platforms, region, featured, sort,
               status, publishedAt, seoTitle, seoDescription
articles       文章：title, slug, type(note/tutorial/guide), excerpt, cover,
               externalUrl(公众号原文链接，可选), content(markdown，填了
               externalUrl 时可不填，二者至少其一), tags, featured, status,
               publishedAt, seo
prompts        提示词：title, slug, description, prompt, model, tags,
               exampleImage, exampleImageUrl, sort, status, publishedAt, seo
pages          单页：title, slug, content(markdown), status, seo
works          作品：name, slug, tagline, cover, url, kind, tech, year,
               description, gallery, featured, sort, status, publishedAt, seo
resource-categories 资源分类：name, slug, icon, description,
               parent(自关联，可空，最多两级), sort, status
resources      资源：title, slug, url(仅 http/https), description,
               category, logo, featured, sort, status, publishedAt, seo
wechat-accounts 公众号账号（仅管理员）：name, appId, appSecret，
               供创作工作台「推送微信」选择使用，密钥不出服务端
site-settings  全局：siteName, tagline, description, logo, contactEmail,
               icp, policeRecord, footerText, worksTitle, worksIntro,
               banners(首页轮播图，最多 3 张：image/title/link，
               未配置时首页显示默认推广卡片)
exports        导出文件：插件自动创建，staticDir=data/exports，仅管理员可读
imports        导入文件：插件自动创建，staticDir=data/imports，仅管理员可读
```

所有公开内容必须带 `status`，前台只展示 `published`。

## 4. 权限契约

- 公网：只读。
- 后台：只有 `admin` / `editor` 能写。
- `users` 集合只有已登录用户可读，只有管理员可创建/删除。
- `wechat-accounts` 仅管理员可读写；创作工作台只通过服务端接口拿到账号名称，不暴露 AppSecret。
- `media` 公网可读，只有管理员/编辑可上传。
- 不提供公开注册、评论、投稿、点赞、收藏接口。

## 5. 路由契约

```text
/                         首页
/tools                    工具列表
/tools/[slug]             工具详情
/resources                资源导航（分类树 + 资源列表，支持 ?c=分类&q=搜索）
/resources/[slug]         资源详情（外链按钮跳转第三方）
/categories/[slug]        分类跳转 /tools?category=
/articles                 文章列表
/articles/[slug]          文章详情
/prompts                  提示词列表
/prompts/[slug]           提示词详情
/works                    作品集列表
/works/[slug]             作品集详情
/search?q=                搜索
/about                    关于
/privacy                  隐私政策
/disclaimer               免责声明
/admin                    Payload 后台
/admin/content-transfer  后台自定义视图：五类内容单条/多条导入导出（zip 打包；见 docs/content-publisher-design.md 5.4）
/api/health               健康检查
/api/publisher/v1/metadata  发布元数据查询（Bearer 发布令牌，只读）
/api/publisher/v1/entries   发布新增条目（Bearer 发布令牌，默认草稿；见 docs/content-publisher-design.md）
/api/publisher/v1/entries/{kind}        发布内容多条导出（Bearer 发布令牌，分页，含草稿）
/api/publisher/v1/entries/{kind}/{slug} 发布内容单条导出（Bearer 发布令牌，含草稿）
/api/admin-content/export  后台内容导出（admin/editor 会话，POST JSON → zip 下载，限流 10/min）
/api/admin-content/import  后台内容导入（admin/editor 会话，multipart .md/.zip，一律草稿、冲突跳过，限流 10/min）
/sitemap.xml              sitemap
/robots.txt               robots
```

## 6. 数据访问层契约

页面只能通过 `src/lib/data` 取数据：

```ts
getSiteSettings()
getCategories()
getTags()
getTools({ category?, q?, page?, limit?, featured? })
getToolBySlug(slug)
getRelatedTools(categoryId, excludeId, limit?)
getArticles({ q?, page?, limit?, featured?, tag? })
getArticleBySlug(slug)
getPrompts({ q?, page?, limit?, tag? })
getPromptBySlug(slug)
getWorks({ kind?, q?, page?, limit?, featured? })
getWorkBySlug(slug)
getRelatedWorks(excludeId, limit?)
getAllWorkSlugs()
getResourceCategories()
getResourceCategoryTree()
getResources({ category?, q?, page?, limit?, featured? })
getResourceBySlug(slug)
getRelatedResources(categoryId, excludeId, limit?)
getResourceNavGroups(limitPerCategory?)
getAllResourceSlugs()
getPageBySlug(slug)
getAllToolSlugs()
getAllArticleSlugs()
getAllPromptSlugs()
```

返回类型使用 `src/payload-types.ts` 中的 `Tool`、`Article`、`Prompt`、`Work`、`Page`、`Category`、`Tag`、`SiteSetting`。

## 7. UI 契约

通用组件：

```text
Container, Button, buttonClass, Badge, SectionHeader,
SearchInput, EmptyState, Pagination,
SiteHeader, SiteFooter, MobileMenu, NavLink
```

内容组件：

```text
ToolCard, ToolLogo
ArticleCard
PromptCard, CopyButton
WorkCard, WorkCover
ResourceCard, ResourceTree, ResourcesMenu
Markdown
StaticPage
```

设计令牌：

```css
--color-canvas: #f8fafc;
--color-surface-soft: #f1f5f9;
--color-primary: #2563eb;
--color-primary-deep: #1d4ed8;
--color-primary-soft: #eff6ff;
--color-primary-line: #bfdbfe;
--color-primary-ink: #1e40af;
--color-warm-soft: #fef3c7;
--color-warm-ink: #92400e;
--color-ink: #1e293b;
--color-body: #334155;
--color-muted: #5b6b7f;
--color-line: #dde5ef;
```

风格：冷白画布、蓝色主色、浅蓝点缀，黄色只保留在 Logo 和少量暖色标签中；圆角 16~24px、轻阴影、移动端优先。

阅读对比度：正文使用 `--color-body`，次要信息使用 `--color-muted`；在画布、白色、浅蓝和暖色底上均保持 WCAG AA 正文对比度，不使用透明度制造浅色文字。

后台管理约定：

- 后台品牌样式统一写在 `src/app/(payload)/custom.scss`，主色沿用 `--color-primary`。
- 自定义后台组件放在 `src/components/admin/**`，通过 `src/payload.config.ts` 的 `admin.components` 挂载。
- 「站点设置」按用途拆成 Tab；「创作设置」按 `imageBedProvider` 条件显示对应配置。
- 密钥类字段（AppSecret、图床 Secret/Token）必须使用 `SecretText` 掩码组件，不得直接明文平铺。
- 修改后台组件后必须执行 `npm run generate:importmap`，并随代码提交 `src/app/(payload)/admin/importMap.js`。

## 8. 合规契约

前台禁止出现：

- 注册 / 登录 / 用户中心
- 评论 / 留言 / 论坛 / 社区
- 公开投稿 / UGC 展示
- 点赞 / 收藏 / 积分 / 会员
- 广告 / 付费收录 / 返利链接
- 在线 AI 生成 / 聊天
- 新闻聚合 / 全文转载
- 翻墙 / 代理 / 破解 / 代充 / 账号共享 / API 中转

Footer 预留 ICP 备案号和公安备案号，从 `site-settings` 读取。

## 9. 质量门禁

本地迭代阶段复用已启动的 dev server，小改动跑 `npm run typecheck` 并访问受影响路由验证即可，不需要每次全量 `npm run build`（详见 `AGENTS.md` 8.4）。

合并前必须通过：

```bash
npm run build
npm run seed
npm run start
```

路由检查：

```text
/ /tools /tools/[slug] /articles /articles/[slug]
/resources /resources/[slug]
/prompts /prompts/[slug] /search /about /privacy /disclaimer
/works /works/[slug]
/api/health /sitemap.xml /robots.txt /admin
```

额外检查：

- 公网写入返回 403
- 移动端 390px 无横向滚动
- 后台可登录、可新增/编辑/发布内容
- 图片有 alt
- Docker 重启后 SQLite 和图片不丢
