# 多 Agent 实施计划

项目：小钥的小站
目标：个人备案的 AI 工具 / 提示词 / 学习笔记站，前台只读，后台单管理员维护，Docker 部署。

## 1. 编队

### 方案 A：精益 4+1（推荐）

| Agent | 职责 | 主要产出 |
|---|---|---|
| A0 Orchestrator | 契约、拆分、集成、验收 | `docs/contracts.md`、最终构建 |
| A1 Foundation | Next/Payload/SQLite、Docker、健康检查 | 能跑的空站 + `/admin` |
| A2 CMS/Data | Collections、权限、Seed、数据层 | 数据模型 + 示例数据 |
| A3 Frontend | 设计系统、布局、全部页面 | 前台页面 |
| A4 QA/Compliance | 构建、路由、响应式、合规、Docker 冒烟 | QA 报告 |

### 方案 B：并行 6+1

| Agent | 职责 |
|---|---|
| A0 Orchestrator | 契约、集成、验收 |
| A1 Foundation | 工程底座、Docker |
| A2 CMS/Data | 数据模型、权限、Seed |
| A3 Design System | 设计令牌、UI Kit、Header/Footer |
| A4 Tools Domain | 首页、工具、分类、搜索 |
| A5 Content Domain | 文章、提示词、单页、SEO |
| A6 QA/Compliance | 测试、合规、部署验证 |

文件所有权见 `docs/contracts.md`。

## 2. 执行波次

### Wave 0：底座（A1，阻塞）

- 安装依赖，跑通 `next dev`
- Payload + SQLite，`/admin` 可打开
- `/api/health` 返回 200
- Dockerfile / compose / Caddyfile 骨架

验收：

```bash
npm run build
npm run start
curl -I http://localhost:3000/api/health
```

### Wave 1：数据 + 设计（A2、A3 并行）

- A2：collections、权限、seed、数据访问层、生成类型
- A3：tokens、UI Kit、Header/Footer、响应式导航

验收：

```bash
npm run seed
npm run build
```

### Wave 2：页面（A4、A5 并行）

- A4：首页、工具列表/详情、分类、搜索
- A5：文章、提示词、关于/隐私/免责、sitemap/robots

验收：所有路由 200，390/768/1440 正常。

### Wave 3：后台 + 集成（A2 + A0）

- 后台中文标签、字段分组、默认排序
- 发布后刷新前台
- 媒体上传
- 管理员 seed
- 公网写入 403

### Wave 4：QA + 合规 + 部署（A6 + A0）

- 构建、路由、搜索、分页、404
- 响应式截图
- Lighthouse
- 合规检查
- Docker build / compose up / 数据持久化 / 备份恢复

## 3. 协作机制

### git worktree

```bash
git init
git add .
git commit -m "chore: init"
git worktree add ../xiaoyao-foundation -b feat/foundation
git worktree add ../xiaoyao-data -b feat/data
git worktree add ../xiaoyao-design -b feat/design
git worktree add ../xiaoyao-tools -b feat/tools
git worktree add ../xiaoyao-content -b feat/content
git worktree add ../xiaoyao-qa -b feat/qa
```

合并顺序：

```text
feat/foundation → main
feat/data       → main
feat/design     → main
feat/tools      → main
feat/content    → main
feat/qa         → main
```

### 单工作区

不要同时写同一目录。并行只用于读代码、审查、出方案。

## 4. Agent 任务模板

```text
角色：A2 CMS/Data
项目：D:\aicode\xiaoyao-site
只允许修改：
  src/payload.config.ts
  src/collections/**
  src/globals/**
  src/seed.ts
  src/lib/data/**
  src/lib/payload.ts
禁止修改：
  package.json、Dockerfile、src/app/(site)/**、src/components/**
输入契约：docs/contracts.md
任务：
  1. 实现 users/media/categories/tags/tools/articles/prompts/pages/site-settings
  2. 公网只读，只有 admin/editor 能写
  3. seed 至少 8 个分类、15 个工具、6 篇文章、6 个提示词
  4. 生成 payload-types.ts
验收：
  npm run seed
  npm run build
约束：
  个人备案，不做评论/注册/投稿/UGC/广告/新闻聚合
  中文界面，移动端优先
  不新增依赖，需要时向 A1 申请
完成后报告：改动文件、运行命令、遗留问题
```

## 5. 质量门禁

- `npm run build` 通过
- `npm run seed` 可重复执行
- 公开路由全部 200
- `/admin` 需要登录
- 公网 POST/PATCH/DELETE 返回 403
- 移动端无横向滚动
- 无评论/注册/投稿/广告/新闻聚合代码
- Docker 重启后数据不丢
- 备份可恢复

## 6. 风险与处理

| 风险 | 处理 |
|---|---|
| Next 与 Payload 版本不兼容 | 锁定版本，先跑通 Wave 0 |
| SQLite 并发写 | 个人站写入少；后续换 Postgres |
| Payload importMap 缺组件 | 改后台组件后跑 `generate:importmap` |
| 后台 CSS 丢失 | `(payload)/layout.tsx` 引入 `@payloadcms/next/css` |
| 上传图片丢失 | `public/media` 挂 Docker volume |
| 多 Agent 冲突 | 文件所有权 + 契约冻结 + 合并顺序 |
| 个人备案违规 | QA 做代码级检查，禁止 UGC/广告/新闻聚合 |
