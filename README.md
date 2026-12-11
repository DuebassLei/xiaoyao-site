# 小钥的小站

个人备案的 AI 工具 / 提示词 / 学习笔记站点。

- 前台：只读内容站，无注册、无评论、无投稿、无广告
- 后台：单管理员 Payload CMS，维护工具、提示词、文章和单页
- 技术栈：Next.js 16 + React 19 + Payload CMS 3 + SQLite + Tailwind CSS 4
- 部署：Docker Compose + Caddy，一条命令上线

## 文档

- [上线部署手册](docs/deploy.md)
- [工程契约](docs/contracts.md)
- [多 Agent 实施计划](docs/agent-plan.md)

## 本地启动

要求 Node.js 24.22.3+（Payload 3.94 要求）。

```bash
npm install
cp .env.example .env
npm run migrate   # 按 src/migrations 建表（空库也要先跑这一步）
npm run seed      # 初始化管理员和示例内容
npm run dev
```

打开：

- 前台：http://localhost:3000
- 后台：http://localhost:3000/admin

默认管理员来自 `.env`：

```text
ADMIN_EMAIL=admin@xiaoyao.local
ADMIN_PASSWORD=xiaoyao-admin-2026
```

首次登录后请立刻在后台修改密码。

## 常用命令

```bash
npm run dev                # 开发
npm run build              # 生产构建
npm run start              # 生产启动
npm run seed               # 初始化管理员和示例内容（可重复执行）
npm run migrate            # 执行待应用的数据库迁移（容器启动时自动跑）
npm run migrate:create     # 改集合字段后生成迁移文件，需人工审查 SQL
npm run migrate:status     # 查看迁移状态
npm run data:export        # 导出全部内容和图片到 backups/
npm run data:import -- backups/export-xxx   # 从备份导入
npm run generate:types     # 修改 collections 后生成类型
npm run generate:importmap # 修改后台组件后生成 import map
```

## 目录结构

```text
src/
  app/
    (site)/                前台页面
    (payload)/             Payload 后台和 API
    api/health             健康检查
  collections/             Payload 内容模型
  globals/                 站点设置
  components/              页面组件
  lib/data/                前台数据访问层
  seed.ts                  初始化脚本
  payload.config.ts        Payload 配置
public/
  logo.png                 站点 Logo
  media/                   后台上传图片
data/
  payload.db               SQLite 数据库
Dockerfile
docker-compose.yml
Caddyfile
```

## 内容管理

后台左侧菜单：

- **内容 → AI 工具**：名称、Logo、简介、官网、分类、标签、定价、平台、精选、状态
- **内容 → 分类 / 标签**：维护筛选维度
- **内容 → 文章笔记**：Markdown 正文，支持草稿/发布
- **内容 → 提示词**：提示词正文、适用模型、标签
- **内容 → 单页**：关于、隐私政策、免责声明
- **系统 → 站点设置**：站名、Logo、备案号、联系邮箱
- **系统 → 管理员**：后台账号

发布状态：

- `草稿`：前台不可见
- `已发布`：前台可见

`sort` 数字越小越靠前；`featured` 控制首页精选。

## Docker 部署

> 完整的服务器准备、DNS、环境变量、HTTPS 证书、备份、回滚和上线检查清单见 [docs/deploy.md](docs/deploy.md)。

### 1. 准备服务器

- 一台已备案的大陆服务器
- 域名解析到服务器 IP
- 安装 Docker 和 Docker Compose
- 放行 80 / 443 端口

### 2. 配置环境变量

```bash
cp .env.example .env
```

编辑 `.env`：

```text
DATABASE_URI=file:/app/data/payload.db
PAYLOAD_SECRET=换成一串足够长的随机字符串
NEXT_PUBLIC_SERVER_URL=https://你的域名
SITE_DOMAIN=你的域名
ADMIN_EMAIL=你的邮箱
ADMIN_PASSWORD=一个强密码
TZ=Asia/Shanghai
```

`PAYLOAD_SECRET` 可以用：

```bash
openssl rand -base64 48
```

校验配置：

```bash
docker compose config
```

### 3. 构建并启动

```bash
# 2 GB 机器建议先检查 swap；详细步骤见 docs/deploy.md 第 7 节
docker compose build web
docker compose up -d
# 首次初始化：先停 web 再用一次性容器跑，避免和 web 进程抢 SQLite 写锁
docker compose stop web
docker compose run --rm --no-deps web npm run seed
docker compose start web
```

`npm run seed` 只在第一次部署时执行。它会写入示例内容；后续更新不要重复执行，否则会覆盖同 slug 的示例内容。中途失败可以直接重跑（按 slug upsert，幂等）。

打开 `https://你的域名/admin` 登录后台。

Caddy 会自动申请 HTTPS 证书。首次启动如果证书申请失败，检查域名解析和 80/443 端口。

### 4. 查看状态

```bash
docker compose ps
docker compose logs -f web
curl https://你的域名/api/health
```

### 5. 更新版本

先备份数据库：

```bash
mkdir -p backups
docker compose exec -T web sh -c 'cat /app/data/payload.db' > backups/payload-$(date +%F).db
```

然后拉代码并重建：

```bash
git pull
# 2 GB 主机建议先停 web 腾出内存；构建期间网站不可用
docker compose stop web
docker compose build web
docker compose up -d
docker compose ps
```

一般不需要再执行 `npm run seed`。SQLite 数据和上传图片在 Docker named volume 里，重新构建不会丢。

## 备份与恢复

### 备份数据库

```bash
mkdir -p backups
docker compose exec -T web sh -c 'cat /app/data/payload.db' > backups/payload-$(date +%F).db
```

### 备份图片

```bash
docker run --rm \
  -v xiaoyao-site_xiaoyao_media:/media:ro \
  -v "$PWD/backups":/backup \
  alpine tar czf /backup/media-$(date +%F).tar.gz -C /media .
```

> 卷名前缀默认是项目目录名，可用 `docker volume ls` 确认。

### 恢复

```bash
docker compose down
docker run --rm -v xiaoyao-site_xiaoyao_data:/data -v "$PWD/backups":/backup alpine \
  sh -c 'cp /backup/payload-2026-12-01.db /data/payload.db'
docker compose up -d
```

恢复图片类似，把 tar 解压回 `xiaoyao_media` 卷。

## 数据导入导出

两种方式，按场景选：

**后台点按钮** —— 打开任意内容集合（文章笔记 / 提示词 / 作品集 / AI 工具等），列表右上角有「导出」「导入」，可选字段、选 CSV 或 JSON、按筛选条件导出。适合批量改内容。注意它只导出记录，不含图片文件。

**命令整站迁移** —— 内容 JSON + 图片一起打包，适合换服务器或换数据库：

```bash
npm run data:export                              # 生成 backups/export-20261202-160000.tar.gz
npm run data:import -- backups/export-20261202-160000.tar.gz
```

- 包含：分类、标签、图片、AI 工具、文章笔记、提示词、作品集、单页、站点设置
- 导入按 `slug` 合并：已存在就更新，不存在就新建，可以反复执行不会产生重复
- 图片按文件名复用，缺失的图片文件会在结论里列出来
- 导入不再自动建表：空库先跑 `npm run migrate`（容器启动时会自动执行），再导入

Docker 环境里用：

```bash
docker compose exec web npm run data:export
docker compose cp web:/app/backups ./backups

# 导入
docker compose cp backups/export-xxx.tar.gz web:/app/backups/
docker compose exec web npm run data:import -- backups/export-xxx.tar.gz
```

### 提示词批量导入

适合让 AI 按固定格式整理提示词后一次性导入。把 JSON 放到 `data/imports/prompts.json`，然后执行：

```bash
npm run prompts:import                            # 默认读取 data/imports/prompts.json
npm run prompts:import -- D:/path/prompts.json    # 或指定文件
```

顶层可以是数组，也可以是 `{ "prompts": [...] }`。字段示例：

```json
[
  {
    "title": "小红书种草文案",
    "slug": "xiaohongshu-seeding-copy",
    "description": "按产品卖点生成自然的种草文案",
    "prompt": "你是一位……",
    "model": ["general", "chatgpt"],
    "tags": ["写作", "社媒"],
    "status": "published",
    "sort": 100,
    "exampleImage": "https://cdn.example.com/prompts/xhs.png",
    "seoTitle": "",
    "seoDescription": ""
  }
]
```

- 必填 `title`、`slug`、`prompt`，按 `slug` 新增或更新，可重复执行
- `slug` 只允许小写英文、数字、连字符
- `model` 取值：`general / chatgpt / claude / gemini / deepseek / midjourney / video`
- `tags` 填名称数组，不存在会自动创建
- `exampleImage` 可填图片文件名、media ID 或 http/https 图片链接；也可以单独用 `exampleImageUrl`，外链优先展示
- `status` 默认 `published`；发布时未填 `publishedAt` 会自动补当前时间
- 规范外的字段会打印提醒，便于发现 AI 生成时的笔误
- 详细说明见 [import-prompts.ts](scripts/data/import-prompts.ts) 顶部注释

> 提示词新增了 `exampleImageUrl` 字段。本地开发会自动同步数据库结构；已有线上库在部署前需要先同步该字段（迁移），否则查询会报错。

## 个人备案合规注意

本站按“只读内容站 + 单管理员后台”设计，前台没有：

- 用户注册 / 登录
- 评论 / 留言 / 论坛
- 公开投稿 / UGC 展示
- 点赞 / 收藏 / 积分 / 会员
- 广告 / 付费收录 / 返利链接
- 在线 AI 生成或聊天服务
- 新闻聚合 / 全文转载

内容运营时注意：

1. AI 工具只做介绍和官网链接，不提供账号代充、共享、破解、API 中转或绕过访问限制的服务。
2. 不发布“翻墙”“机场”“破解版”“绿色版”等内容。
3. 文章尽量原创；引用他人内容只做简短摘录并注明来源。
4. AI 生成的图片或文字，在相应位置标注。
5. 不放广告联盟、付费推广、CPS 返利链接。
6. Footer 的 ICP 备案号和公安备案号在后台“站点设置”里填写。
7. 网站名称、备案性质、实际内容保持一致。

> 各省管局审核口径不同，最终以当地管局和云服务商要求为准。

## 常见问题

### 后台页面没有样式

确认 `src/app/(payload)/layout.tsx` 顶部有：

```ts
import '@payloadcms/next/css'
```

### 修改了 collections 后类型报错

```bash
npm run generate:types
npm run generate:importmap
npm run build
```

### 上传图片 404

确认 `public/media` 有写权限；Docker 部署时它挂载到 `xiaoyao_media` 卷。

### SQLite 数据库锁住

个人站写入很少，一般不会遇到。避免多个容器同时写同一个数据库文件。

### 想换成 PostgreSQL

Payload 支持切换 adapter。把 `@payloadcms/db-sqlite` 换成 `@payloadcms/db-postgres`，修改 `payload.config.ts` 的 `db` 配置和 `DATABASE_URI`，再补一个 postgres 服务即可。当前数据可以用脚本迁移。

## 后续可以加

- 搜索索引（Meilisearch / SQLite FTS5）
- ISR 和按需 revalidate
- 自托管 Umami 统计
- RSS
- 图片转 OSS/COS
- Payload migrations
