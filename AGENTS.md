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

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
