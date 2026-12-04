# 小钥的小站 · Agent 开发规范

本文件是 Agent 在本仓库工作时必须遵守的约定入口。完整的接口契约见 `docs/contracts.md`，部署说明见 `docs/deploy.md`，多 Agent 分工计划见 `docs/agent-plan.md`。

## 1. 项目定位（不可违背）

- 国内 ICP 备案的个人**只读**内容站：前台无任何用户交互（无注册/登录/评论/点赞/收藏/投稿/UGC）。
- 仅单管理员通过 `/admin`（Payload CMS）管理内容。
- 前台只展示 `status = 'published'` 的内容，其余状态一律不可见。
- 禁止出现广告、付费收录、返利链接、在线 AI 生成、新闻转载等合规敏感功能（完整清单见 `docs/contracts.md` 第 8 节）。

## 2. 冻结的技术基线（禁止擅自升级大版本）

| 项 | 版本 |
|---|---|
| Node.js | 24.22.3+ |
| Next.js | 16.4.6（App Router） |
| React | 19.3.1 |
| Payload CMS | 3.94.2（含 import-export 插件，同版本） |
| 数据库 | SQLite（`@payloadcms/db-sqlite`，WAL 模式，busyTimeout 15s） |
| 样式 | Tailwind CSS 4 |
| 部署 | Docker Compose + Caddy（自动 HTTPS） |

新增依赖属于 Foundation 职责，普通任务不要自行添加依赖。

## 3. 架构分层（必须遵守）

```text
src/collections/**    内容模型（Articles/Prompts/Tools/Works/Pages/Categories/Tags/Media/Users/SiteSettings）
src/globals/**        全局配置
src/lib/data/**       唯一的数据访问层 —— 页面只能从这里取数据，禁止在页面里直接调 payloadLocalAPI
src/lib/payload.ts    Payload 实例
src/app/(site)/**     前台路由
src/app/(payload)/**  后台路由
src/app/api/**        API 路由（如 /api/health）
src/payload-types.ts  生成文件，只能 import，禁止手改（改模型后跑 npm run generate:types）
src/seed.ts           幂等 seed 脚本
scripts/data/**       数据导出/导入/提示词批量导入（按 slug 幂等合并）
scripts/qa/**         冒烟测试
```

## 4. 关键开发规则

1. **数据访问**：前台页面取数一律通过 `src/lib/data` 的函数（`getTools`、`getArticleBySlug` 等，完整列表见 `docs/contracts.md` 第 6 节），返回类型用 `src/payload-types.ts`。
2. **权限模型**（`src/collections/access.ts`）：除明确公开的集合（如 `media`）外，内容集合默认仅管理员可访问；写操作仅 `admin`/`editor`。新增集合必须显式声明 access，不得默认放开。
3. **新增/修改集合字段后**：先跑 `npm run generate:types`，线上部署前必须先跑 `npm run migrate` 同步数据库结构，否则会数据不匹配。
4. **UI 风格**：冷白画布 + 蓝色主色（设计令牌见 `docs/contracts.md` 第 7 节），圆角 16~24px、移动端优先、正文对比度满足 WCAG AA。通用组件放 `src/components/ui/**`，不要重复造轮子。
5. **路由**：新增页面需同步更新 `docs/contracts.md` 第 5 节的路由契约、`src/app/sitemap.ts`，并确认 `/robots.txt` 正常。
6. **合规红线**：前台禁止任何写操作入口和交互功能；Footer 的 ICP/公安备案号从 `site-settings` 读取，不要硬编码。
7. **提交规范**：`feat:` / `fix:` / `perf:` 等前缀命名。

## 5. 常用命令

```bash
npm run dev              # 本地开发
npm run build            # 构建（合并前必须通过）
npm run seed             # 幂等填充示例数据（合并前必须跑通）
npm run start            # 启动（合并前必须通过）
npm run smoke            # 冒烟测试
npm run generate:types   # 改集合后重新生成类型
npm run migrate          # 数据库迁移（线上部署前必须先跑）
npm run data:export      # 整站数据导出
npm run data:import      # 整站数据导入
npm run prompts:import   # 批量导入提示词（按 slug 幂等合并）
```

## 6. 质量门禁与部署注意

- 合并前必须通过：`npm run build` → `npm run seed` → `npm run start`，并检查全部路由 + `/api/health`。
- SQLite 多进程写入依赖 WAL 模式和 busyTimeout=15s，不要改动或移除该配置，否则会出现锁冲突。
- Docker 重启后 SQLite 数据和上传图片不能丢，改部署配置时注意挂载卷。
- 移动端 390px 宽度下不得出现横向滚动；图片必须有 alt。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
