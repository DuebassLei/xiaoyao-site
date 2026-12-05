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
src/collections/**    内容模型（Articles/Prompts/Tools/Works/Pages/Categories/Tags/Resources/ResourceCategories/Media/Users/SiteSettings）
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
3. **schema 变更只走 migrations（push 已全局关闭）**：改集合字段 → `npm run migrate:create <名字>` → 审查 SQL → `npm run migrate` → `npm run generate:types`。禁止用 drizzle push 补结构，它在 SQLite 上不幂等（详见 8.3）。
4. **UI 风格**：冷白画布 + 蓝色主色（设计令牌见 `docs/contracts.md` 第 7 节），圆角 16~24px、移动端优先、正文对比度满足 WCAG AA。通用组件放 `src/components/ui/**`，不要重复造轮子。
5. **路由**：新增页面需同步更新 `docs/contracts.md` 第 5 节的路由契约、`src/app/sitemap.ts`，并确认 `/robots.txt` 正常。
6. **合规红线**：前台禁止任何写操作入口和交互功能；Footer 的 ICP/公安备案号从 `site-settings` 读取，不要硬编码。
7. **提交规范**：`feat:` / `fix:` / `perf:` 等前缀命名。

## 5. 常用命令

```bash
npm run dev              # 本地开发（已在运行就复用，见 8.4）
npm run typecheck        # 类型检查（本地小改动优先用它，不必全量构建）
npm run build            # 全量构建（仅合并前或构建配置变更时执行）
npm run seed             # 幂等填充示例数据（合并前必须跑通）
npm run start            # 启动（合并前必须通过）
npm run smoke            # 冒烟测试
npm run generate:types   # 改集合后重新生成类型
npm run migrate          # 执行待应用的迁移（容器启动时自动跑）
npm run migrate:create   # 改集合字段后生成迁移文件，需人工审查 SQL
npm run migrate:status   # 查看迁移执行状态（Name / Batch / Ran）
npm run migrate:baseline # 老库接入 migrations 时打基线标记（一次性，谨慎）
npm run db:align         # 对比库与最新 snapshot，补齐缺列/缺索引（加 --fix 执行）
npm run data:export      # 整站数据导出
npm run data:import      # 整站数据导入
npm run prompts:import   # 批量导入提示词（按 slug 幂等合并）
npm run db:sync          # 等价于 npm run migrate（保留旧名供部署脚本调用）
```

## 6. 质量门禁与部署注意

本地迭代阶段不要每次全量构建：优先复用已启动的 dev server，小改动跑 `npm run typecheck` 并访问受影响路由验证即可（见 8.4）；下面的门禁只在合并前执行。

- 合并前必须通过：`npm run build` → `npm run seed` → `npm run start`，并检查全部路由 + `/api/health`。
- SQLite 多进程写入依赖 WAL 模式和 busyTimeout=15s，不要改动或移除该配置，否则会出现锁冲突。
- Docker 重启后 SQLite 数据和上传图片不能丢，改部署配置时注意挂载卷。
- 移动端 390px 宽度下不得出现横向滚动；图片必须有 alt。

## 7. Git 提交与推送环境注意

本仓库有两种开发环境，推送方式不同，推送前先确认自己处于哪种环境。

### 7.1 远程 SSH 开发环境（Trae 云端 Linux 工作区）

#### 7.1.1 远程环境搭建与预览（2026-12 验证过的完整流程）

远程云端机器是干净的 Ubuntu 24.04，**没有预装 Node.js**，首次搭建按以下步骤：

1. 安装 Node.js 24（项目要求 >= 24.22.3；沙箱只允许写 `~/.local/lib`、`~/.local/share` 等目录，不要装到 `~/.local/opt`）：

   ```bash
   curl -fsSL -o /tmp/node.tar.gz https://nodejs.org/dist/latest-v24.x/node-v24.23.0-linux-x64.tar.gz
   mkdir -p ~/.local/lib && tar -xzf /tmp/node.tar.gz -C ~/.local/lib
   mv ~/.local/lib/node-v24.23.0-linux-x64 ~/.local/lib/node24
   export PATH=~/.local/lib/node24/bin:$PATH
   ```

   注意用 `.tar.gz` 包，沙箱内的 `xz` 缺 `XZ_5.4` 库版本，`.tar.xz` 解压会失败。每次新开 Shell PATH 不保留，需重新 export。

2. 安装依赖：`npm ci --no-audit --no-fund`（npm 会警告 install-scripts 被跳过，但 sharp/esbuild 实际可用，`node -e "require('sharp')"` 验证即可）。
3. **必须先创建 `data/` 目录**（`mkdir -p data`）：SQLite 库文件是 `file:./data/payload.db`，目录不存在时 libsql 报 `ConnectionFailed(...: 14)`，页面返回 500。
4. 启动开发服务器（绑定 0.0.0.0 便于端口转发）：

   ```bash
   export PATH=~/.local/lib/node24/bin:$PATH && npm run dev -- -H 0.0.0.0 -p 3000
   ```

5. 预览方式：Trae 云端工作区用 IDE 的「端口（Ports）」面板转发 3000 端口，点击即可在本地浏览器访问；验证 `/about`、`/`、`/admin` 均应返回 200。
6. 远程库是全新 SQLite，站内无内容；需要示例数据和管理员账号跑 `npm run seed`（凭据取自 `.env` 的 ADMIN_EMAIL/ADMIN_PASSWORD）。

#### 7.1.2 Git 推送

- **只能用 SSH 推送**，HTTPS 会失败：环境中没有存储 GitHub 凭据，且 `GIT_ASKPASS` 指向一个不存在的 Windows 路径，HTTPS 会报 `could not read Username`。
- 远程已切换为 SSH：`git remote set-url origin git@github.com:DuebassLei/xiaoyao-site.git`（已配置，勿改回 HTTPS）。
- SSH 密钥在 `~/.ssh/id_ed25519`，公钥已添加到 GitHub（DuebassLei）。若推送报 `Permission denied (publickey)`，说明密钥失效，需让用户重新在 https://github.com/settings/keys 添加 `~/.ssh/id_ed25519.pub` 的内容。
- 推送命令：`env -u GIT_ASKPASS git push origin master`（清掉坏的环境变量；改用 SSH 后一般不需要交互输入）。
- 写 `~/.ssh` 属于沙箱限制路径，生成/修改密钥时需要跳出沙箱执行。
- 提交身份未配置时会自动用 `Ubuntu <ubuntu@localhost.localdomain>`，建议首次提交前设置：
  `git config --global user.name "DuebassLei"` / `git config --global user.email <GitHub 邮箱>`。

### 7.2 本地开发环境（Windows / macOS）

- 走 HTTPS 即可，凭据由 Trae 的 askpass 或系统凭证管理器提供，正常 `git push` 不需要额外配置。
- 若远程是 SSH 地址（被云端改过），本地首次推送前改回：`git remote set-url origin https://github.com/DuebassLei/xiaoyao-site.git`。
- 本地推送前先 `git pull --rebase`，避免云端环境已推送新提交导致冲突。

### 7.3 通用规则

- 推送目标分支是 `master`；只推用户明确要求提交的内容，不要顺手提交无关改动。
- 提交信息遵循第 4 节第 7 条的前缀规范。
- `.env`、`data/`、`public/media/` 永远不入库。

## 8. 公众号文章同步 Runbook（2026-12 已验证，直接照做，不要重新试探）

文章笔记支持混合模式：`articles.externalUrl` 填公众号链接时，前台卡片直接跳转微信原文（卡片角标「公众号原文 ↗」），`content` 可留空；两者至少填其一（后台有校验）。纯外链文章的站内详情页显示「首发于公众号」引导页。

### 8.1 抓取文章元信息（已验证可用的请求方式）

公众号没有文章 API（个人订阅号无权限），按以下方式抓单篇页面：

```bash
curl -sL "<公众号文章URL>" \
  -A "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.49" \
  -o wechat.html
```

- 用上面的 iPhone + MicroMessenger UA 可以拿到完整 HTML（约 4MB）；内置网页抓取工具（WebFetch 等）会被微信拦截返回空内容，不要用。
- 从 HTML 提取元信息（PowerShell 正则）：
  - 标题：`<meta property="og:title" content="..."`
  - 摘要：`<meta property="og:description" content="..."`
  - 封面：`<meta property="og:image" content="...">`（mmbiz.qpic.cn 域名）
  - 发布时间：`var createTime = 'YYYY-MM-DD HH:mm'`（+08:00）
  - 公众号名称：`var nickname = htmlDecode("...")`
- 提取完立即删除 `wechat.html`，不要留在仓库里。

### 8.2 封面图入库 + 创建文章（Local API 一次性脚本）

用 `npx tsx <临时脚本>` 运行（参考已跑通的写法），要点：

```ts
import 'dotenv/config'
const res = await fetch(coverUrl, { headers: { Referer: 'https://mp.weixin.qq.com/' } }) // mmbiz 图需要带 Referer
const data = Buffer.from(await res.arrayBuffer())

const payload = await getPayload({ config }) // import '../src/payload.config'
const media = await payload.create({
  collection: 'media', overrideAccess: true,
  data: { alt: '<标题>', caption: '来自公众号「小钥AI」' },
  file: { data, mimetype: 'image/jpeg', name: 'wx-<slug>.jpg', size: data.length },
})
await payload.create({
  collection: 'articles', overrideAccess: true,
  data: {
    title, slug: 'wx-<语义化slug>', type: 'guide', // 按内容选 note/tutorial/guide
    excerpt, cover: media.id,
    externalUrl: '<公众号文章URL>', // content 留空，走外链卡片模式
    status: 'published',
    publishedAt: new Date('<createTime +08:00>').toISOString(),
  },
})
process.exit(0)
```

- slug 建议加 `wx-` 前缀避免和站内文章冲突。
- 脚本用完即删；dev server 运行中时并行写 SQLite 是安全的（WAL + busyTimeout 15s）。

### 8.3 schema 变更只走 migrations（push 已关闭）

`src/payload.config.ts` 里 `push: false`，本地和生产都用 `src/migrations` 管理表结构。改集合字段的完整顺序：

1. 改 `src/collections/**` 的字段定义。
2. `npm run migrate:create <语义化名字>`（如 `add-article-source-url`），生成 `src/migrations/<时间戳>_<名字>.ts`。
3. **人工审查生成的 SQL**：SQLite 加列应产出 `ALTER TABLE ... ADD COLUMN`；若出现 `CREATE TABLE __new_*` 重建表，说明改动过重（改类型 / 删列 / 改约束），先确认数据迁移策略再往下走。
4. `npm run migrate` 应用；`npm run migrate:status` 确认 batch 递增。
5. `npm run generate:types` 更新 `payload-types.ts`。

不要再用 `npm run db:sync` 补结构——它现在等价于 `npm run migrate`。drizzle push 在 SQLite 上靠「重建表」实现变更，列和索引重建都不幂等，是生产库卡在 `no such column` / `index already exists` 的根因。

全新空库：`npm run migrate` 会按 `initial` 迁移一次建全所有表，不需要 seed 帮忙建表。

### 8.4 本地服务复用与增量验证（不要重复启动、不要频繁全量 build）

本地开发和测试优先复用已启动的服务，避免重复启动进程和每改一点就 `npm run build`：

1. **先查端口，再决定是否启动**：

   ```powershell
   Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
   # 或：netstat -ano | findstr ":3000"
   ```

   端口已在监听时先探测：

   ```powershell
   curl.exe -s -o NUL -w "%{http_code}" http://localhost:3000/api/health --max-time 10
   ```

   能拿到 HTTP 状态码（200/3xx/404 等）说明服务可用，**直接复用，不要再起一个** `npm run dev` / `npm run start`。

2. **不要随手杀进程**：只有确认服务卡死、跑的是旧产物必须重启，或用户明确要求时才 `taskkill /PID <pid> /F`。`next dev` 同目录重复启动会报 `Another next dev server is already running`，这是提示复用，不是让你换端口再起一个。
3. **本地边改边看用 `npm run dev`**：dev server 自带增量编译和 HMR，已启动就复用；不要为了确认一处改动去跑 `npm run build`。
4. **小改动只做快速验证**：
   - `npm run typecheck`（等价 `tsc --noEmit`）做类型检查；
   - 用 `curl.exe` 或浏览器访问受影响的路由/接口，确认返回正常；
   - 不需要跑 `seed`、全量路由巡检或生产构建。
5. **全量构建只放在合并前或构建配置变更时**：`npm run build` 会全量编译，并与 `.next` 目录共用，**dev server 运行期间不要跑 build**；需要构建时先停 dev server，构建完成再用 `npm run start` 验证。
6. **`npm run start` 是一次性产物服务**：启动后改代码不会生效，必须重新 build + 重启；所以本地迭代优先 `npm run dev`，不要用 `npm run start` 反复重启来验证小改动。
7. **Windows 下 `npm run start` 可能打印 `EADDRINUSE` 但子进程其实已监听 3000**：以端口状态和 HTTP 探测结果为准，不要因为 npm 退出码是 1 就反复启动或杀进程。

判断服务器是否存活统一用：`curl.exe -s -o NUL -w "%{http_code}" http://localhost:3000 --max-time 60`（PowerShell 里 curl 退出码 23/28 不影响读取 HTTP 状态码输出）。

### 8.5 全量拉取公众号历史文章（2026-12 已验证，PC 微信 + Fiddler）

列表接口 `profile_ext?action=getmsg` 强校验微信客户端会话（外部直连返回"请在微信客户端打开链接"，搜狗微信搜索已封锁），必须先抓包：

1. Fiddler Classic 开启 HTTPS 解密（Decrypt HTTPS traffic + 装证书），PC 微信里打开公众号主页并滑动列表，抓 `profile_ext?action=getmsg&...&key=...&uin=...` 请求（QuickExec 输 `?getmsg` 高亮）。
2. 会话三件套必须**配对**：`pass_ticket` + `appmsg_token` + `wap_sid2` 必须来自同一次请求的 Cookie，混用不同会话的参数会报 `ret=-3 no session`。PC 微信每次进入会话 cookie 都会刷新，取最新一条请求的。
3. 请求头要带 PC 微信 UA（`WindowsWechat ... XWEB`）和 Cookie（wxuin/appmsg_token/pass_ticket/wap_sid2），Referer 用 `https://mp.weixin.qq.com/s/index.html?data_version=...`。
4. `general_msg_list` 的 JSON 结构是 `{"list":[...]}`（不是裸数组）。
5. `key` 有效期约 20-30 分钟：**先只翻列表**（每页 10 条，offset += 10，can_msg_continue=1 继续），列表拉完再逐篇抓详情——**详情页不需要 key**，任何时候都能抓。
6. 翻页工具：`node scripts/data/wx-list.mjs "<完整 getmsg URL>" [输出目录] [Cookie头]`；逐篇详情：`node scripts/data/wx-fetch.mjs <URL...> [输出目录]`。
7. 列表里同一篇文章可能出现两条（群发卡片标题 + 文章真实标题），0 字正文的是跳转卡片/视频号动态，属正常现象。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
