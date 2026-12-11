# 上线部署手册

适用：小钥的小站 · Next.js + Payload + SQLite + Docker Compose + Caddy。

## 0. 部署架构

```text
浏览器
  │
  ▼
Caddy :80 / :443  （自动 HTTPS）
  │
  ▼
web:3000          Next.js 前台 + Payload 后台
  ├── /app/data/payload.db      SQLite（Docker volume: xiaoyao_data）
  └── /app/public/media         上传图片（Docker volume: xiaoyao_media）
```

- 应用容器不直接暴露 3000 端口，只允许 Caddy 访问。
- SQLite 和图片都在 named volume 里，重新构建镜像不会丢。
- 后台地址：`https://你的域名/admin`

## 1. 上线前准备

- 已备案的大陆服务器（建议 2C2G 以上）
- 域名已解析到服务器 IP（A 记录）
- ICP 备案已完成；上线后 30 日内完成公安备案
- 服务器放行 `22`、`80`、`443` 端口
- 安装 Docker 和 Docker Compose

DNS 示例：

```text
类型   主机记录   记录值
A      @          你的服务器 IP
A      www        你的服务器 IP
```

## 2. 安装 Docker（Ubuntu 示例）

```bash
curl -fsSL https://get.docker.com | sh
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
```

重新登录 SSH 后验证：

```bash
docker --version
docker compose version
```

> CentOS / Debian / 阿里云 Linux 请按官方文档安装。国内服务器如果拉取镜像慢，可以配置阿里云镜像加速。

## 3. 上传代码

方式一：先推到 GitHub / Gitee，再在服务器 clone。

```bash
git clone <你的仓库地址> xiaoyao-site
cd xiaoyao-site
```

方式二：本地 rsync（不要传 node_modules、.next、data、.env）：

```bash
rsync -avz --exclude node_modules --exclude .next --exclude data \
  --exclude public/media --exclude .env \
  ./xiaoyao-site/ user@服务器IP:/opt/xiaoyao-site/
```

## 4. 生产环境变量

```bash
cd /opt/xiaoyao-site
cp .env.example .env
chmod 600 .env
nano .env
```

生产环境 `.env` 示例：

```text
DATABASE_URI=file:/app/data/payload.db
PAYLOAD_SECRET=把这里换成一串足够长的随机字符串
NEXT_PUBLIC_SERVER_URL=https://你的域名
SITE_DOMAIN=你的域名
ADMIN_EMAIL=你的邮箱
ADMIN_PASSWORD=一个强密码
TZ=Asia/Shanghai
```

生成 `PAYLOAD_SECRET`：

```bash
openssl rand -base64 48
```

注意：

- `NEXT_PUBLIC_SERVER_URL` 必须带 `https://`，结尾不要加 `/`。
- `SITE_DOMAIN` 只写域名，不带 `https://`，不带 `/`。
- `DATABASE_URI` 在 Docker 里会被 `docker-compose.yml` 覆盖为 `file:/app/data/payload.db`，保持这个值即可。
- `.env` 不要提交到 Git。
- `PAYLOAD_SECRET` 上线后不要随意修改，否则后台登录会话会失效（数据不受影响）。

## 5. 环境变量说明

| 变量 | 必填 | 示例 | 说明 |
|---|---|---|---|
| `DATABASE_URI` | 是 | `file:/app/data/payload.db` | SQLite 文件路径 |
| `PAYLOAD_SECRET` | 是 | 随机 48 字节 | Payload 加密密钥 |
| `NEXT_PUBLIC_SERVER_URL` | 是 | `https://xiaoyao.example.com` | 站点完整地址，用于 SEO/sitemap |
| `SITE_DOMAIN` | 是 | `xiaoyao.example.com` | Caddy 申请证书的域名 |
| `ADMIN_EMAIL` | 是 | `you@example.com` | 首次 seed 创建的管理员邮箱 |
| `ADMIN_PASSWORD` | 是 | 强密码 | 首次 seed 创建的管理员密码 |
| `TZ` | 否 | `Asia/Shanghai` | 容器时区 |
| `NODE_ENV` | 自动 | `production` | 由 compose 设置，不用写进 `.env` |

## 6. 校验配置

```bash
docker compose config
```

确认：

- `NEXT_PUBLIC_SERVER_URL` 是 https 域名
- `SITE_DOMAIN` 是裸域名
- `PAYLOAD_SECRET` 不是示例值
- 没有把 `.env` 里的密码打印到公开日志

## 7. 构建并启动

### 2 GB 服务器的内存准备

镜像构建比正常运行更耗内存，首次构建建议配置 2 GB swap 作为缓冲（会占用磁盘，速度比内存慢）。先用 `free -h` 和 `swapon --show` 检查；如果已经有足够的 swap，无需重复创建。以下仅适用于尚无 `/swapfile` 的 Ubuntu 主机，执行前确认磁盘空间充足：

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
# 持久化：确认 /etc/fstab 没有 /swapfile 条目后再执行一次
printf '/swapfile none swap sw 0 0\n' | sudo tee -a /etc/fstab
free -h
```

已有 swapfile 时不要覆盖或重复添加 fstab 条目。部分文件系统不支持 `fallocate` 创建 swapfile，请按系统文档处理。swap 是应急缓冲，不能保证构建一定成功；如仍然 OOM，建议在内存更大的机器或 CI 构建镜像，再推送到服务器运行。

### 构建

```bash
# 老版本正在运行时，建议先停 web，给构建腾内存（网站会短暂不可用）
docker compose stop web
# 有可选 backup 服务时也先停掉它
# docker compose -f docker-compose.yml -f docker-compose.backup.yml stop backup

docker compose build web
docker compose up -d
docker compose ps
docker compose logs -f web
```

构建失败时旧容器仍在，可用 `docker compose start web` 恢复旧版。勿使用 `docker compose down -v`，它会删除数据库和上传文件所在的数据卷。

当前配置给 web 设定 768 MiB 容器上限、384 MiB Node 堆上限，Caddy 上限 128 MiB；Node 堆不等于进程总内存，图片处理等原生内存也会计入容器。`mem_limit` 只限制运行中的容器，不限制镜像构建。

构建阶段已内置的低内存策略（见 Dockerfile 的 builder 阶段与 `next.config.mjs`）：`DOCKER_LOW_MEMORY_BUILD=1` 会启用单 worker、预渲染并发=1 并**关闭预渲染 source map**（`enablePrerenderSourceMaps: false`，这是 `Generating static pages` 阶段 OOM 的主要原因）；同时用 `RAYON_NUM_THREADS=1`、`UV_THREADPOOL_SIZE=2` 压住 Turbopack/libuv 线程数，用 `--max-old-space-size=${NODE_HEAP_MB} --max-semi-space-size=16` 限制 Node 堆。默认 `NODE_HEAP_MB=768`，2G 主机可在 `.env` 或命令行下调到 640：

```bash
# 临时下调构建期堆上限（不改文件）
NODE_HEAP_MB=640 docker compose build web
```

可用 `docker stats`、`free -h` 和 `docker inspect --format '{{.State.OOMKilled}}' "$(docker compose ps -q web)"` 排查内存；若 web 频繁 OOM，应减少负载或升级内存，而不是关闭限制。

`NEXT_PUBLIC_SERVER_URL` 在构建时写入部分静态产物。修改域名后必须重新构建镜像；密钥则只在容器运行时从 `.env` 注入，不要用 Docker build args 传入真实密钥。

Caddy 会自动申请 HTTPS 证书。首次启动可能需要几十秒。

检查：

```bash
curl https://你的域名/api/health
```

返回：

```json
{"ok":true,"service":"xiaoyao-site","time":"..."}
```

## 8. 首次初始化

只在**第一次部署**执行：

```bash
# 先停掉 web，避免两个进程同时写同一个 SQLite 文件
docker compose stop web
# 用一次性容器跑 seed（web 已停，不能再用 exec）
docker compose run --rm --no-deps web npm run seed
docker compose start web
```

> **为什么要先停 web**：SQLite 是单写库，`docker compose exec web` 会在**同一个容器里**再起一个 node 进程，和正在服务的 web 进程抢同一把写锁，一旦撞上就报 `SQLITE_BUSY: database is locked`，seed 会中断在半路（表现为「已写入 15 个工具 / 6 篇文章」之后就报错）。
>
> 配置里已经加了 `busyTimeout: 15000` + `wal: true`（读不阻塞写，写会排队等待），正常情况下并发也不容易失败；但 seed 会改表结构，仍旧建议停服执行。
>
> 如果 seed 中途失败：它是按 slug upsert 的，**幂等安全**，直接按上面的命令重跑即可，不会产生重复数据。
>
> 建表由 migrations 负责：容器启动时会自动执行 `npm run migrate`。用 `docker compose run` 临时跑 seed 时不会走启动命令，先确认迁移已应用（`docker compose run --rm --no-deps web npm run migrate`）；seed 本身不再建表。

会创建：

- 管理员账号（来自 `.env`）
- 8 个分类、10 个标签
- 15 个示例工具
- 6 篇文章、6 个提示词、3 个单页
- 站点设置和 Logo

> 后续更新不要随便执行 seed，它会覆盖同 slug 的示例内容。你自己在后台改过的同 slug 内容会被重置。

## 9. 首次登录后

打开：

```text
https://你的域名/admin
```

用 `.env` 里的 `ADMIN_EMAIL` / `ADMIN_PASSWORD` 登录，然后：

1. 修改管理员密码。
2. 进入「系统 → 站点设置」：
   - 站点名称
   - 副标题
   - 联系邮箱
   - ICP 备案号
   - 公安备案号
   - Footer 文案
3. 新建或编辑一个工具，确认前台能看到。
4. 打开首页、工具页、文章页、提示词页检查移动端。

## 10. 日常更新

更新前先备份数据库（**开 WAL 后不能只 cat 主文件**，见第 12 节）：

```bash
mkdir -p backups
docker compose stop web
docker run --rm \
  -v xiaoyao-site_xiaoyao_data:/data:ro \
  -v "$PWD/backups":/backup \
  alpine tar czf "/backup/db-$(date +%F-%H%M).tar.gz" -C /data .
docker compose start web
```

拉代码并重建：

```bash
git pull
# 2 GB 主机：停掉旧 web 再构建，避免新旧进程争抢内存（会短暂停服）
docker compose stop web
docker compose build web
docker compose up -d
docker compose ps
docker compose logs -f web
```

一般不需要再执行 `npm run seed`。

如果改了 collections 字段，建议先在本地或测试环境验证，再上线。

schema 现在由 `src/migrations` 管理（`push: false`），**容器启动命令会自动执行迁移**，正常发布不需要手工干预：

```dockerfile
CMD ["sh", "-c", "npm run migrate && npm start"]
```

新增集合或字段的发布流程：

1. 本地改完字段定义，生成迁移并审查 SQL：
   ```bash
   npm run migrate:create add-article-source-url   # 名字换成本次变更的语义
   npm run migrate                                 # 本地应用
   npm run generate:types
   ```
2. 迁移文件随代码一起提交，重新构建镜像并 `docker compose up -d`，启动时自动应用。
3. 想在不重启容器的情况下手工执行：
   ```bash
   docker compose run --rm --no-deps web npm run migrate
   docker compose run --rm --no-deps web npm run migrate:status
   ```

迁移失败会阻止容器启动（fail fast，避免结构不一致的库对外服务），排查入口是 `docker compose logs web --tail=100`。

**不要再用 `npm run db:sync` 补结构**，它现在等价于 `npm run migrate`。早期项目用 drizzle push 建库，该机制在 SQLite 上靠「重建表」实现变更，列和索引重建都不幂等，会卡在 `no such column` 或 `index already exists`——这正是 2026-12 提示词批量导入时生产库反复失败的根因。

**老库接入（push 时代建的库，只做一次）**：直接跑 `migrate` 会因为表已存在而全部报错，需要先对齐结构、再打基线标记：

```bash
docker compose stop web

# 1. 对齐结构：按最新 snapshot 补齐缺列 / 缺索引（只做加法，不建表、不删列、不改类型）
docker compose run --rm --no-deps web npm run db:align
docker compose run --rm --no-deps web npm run db:align -- --fix

# 2. 打基线标记（同时清掉 push 遗留的 batch = -1 标记）
docker compose run --rm --no-deps web npm run migrate:baseline -- --force

docker compose start web
```

`db:align` 不带参数时只报告差异，`--fix` 才执行；「缺表」「NOT NULL 无默认值」这类无法安全自动处理的项会单独列出来交给人判断。

`migrate:baseline` 会把 `initial` 迁移标记为已应用，并删除 `payload_migrations` 里 `batch = -1` 的 dev 标记（后者不删，`migrate` 每次都会弹 `data loss will occur` 确认框，容器里必然卡死）。

## 11. 回滚

```bash
git log --oneline
git checkout <上一个稳定版本>
docker compose build
docker compose up -d
```

数据库 volume 不会因为回滚镜像而丢失，但仍建议先备份。

## 12. 备份与恢复

### 备份数据库

数据库现在是 **WAL 模式**（`wal: true`），写入会先落在 `payload.db-wal` 里，
所以**只 `cat payload.db` 会漏数据**。正确做法是停服后整目录打包：

```bash
mkdir -p backups
docker compose stop web
docker run --rm \
  -v xiaoyao-site_xiaoyao_data:/data:ro \
  -v "$PWD/backups":/backup \
  alpine tar czf "/backup/db-$(date +%F-%H%M).tar.gz" -C /data .
docker compose start web
```

如果不想停服，用内容级导出（`npm run data:export`，见本节末尾），它对正在运行的服务是安全的。

### 备份图片

```bash
docker run --rm \
  -v xiaoyao-site_xiaoyao_media:/media:ro \
  -v "$PWD/backups":/backup \
  alpine tar czf /backup/media-$(date +%F).tar.gz -C /media .
```

卷名前缀默认是项目目录名，可用：

```bash
docker volume ls | grep xiaoyao
```

### 恢复数据库

```bash
docker compose down
docker run --rm \
  -v xiaoyao-site_xiaoyao_data:/data \
  -v "$PWD/backups":/backup \
  alpine sh -c 'rm -f /data/payload.db-wal /data/payload.db-shm && tar xzf /backup/db-2026-12-01-1200.tar.gz -C /data'
docker compose up -d
```

> 旧的 `-wal` / `-shm` 残留文件必须先删掉，否则会和还原出来的主库对不上。

### 内容级导入导出

不搬整库、只搬内容时用（内容 JSON + 图片一起打包）：

```bash
docker compose exec web npm run data:export
docker compose cp web:/app/backups ./backups
```

导入到目标环境：

```bash
docker compose cp backups/export-xxx.tar.gz web:/app/backups/
docker compose exec web npm run data:import -- backups/export-xxx.tar.gz
```

- 按 `slug` 幂等合并，重复执行不会产生重复记录
- 图片按文件名复用，图片文件缺失会在结尾列出
- 后台各内容集合列表页也有「导出 / 导入」按钮，但只导出记录、不含图片文件

### 建议

- 每天备份一次，至少保留 7 天
- 备份文件同步到 OSS / COS / 另一台机器
- 大版本更新前手动备份一次

## 13. HTTPS 证书排查

查看 Caddy 日志：

```bash
docker compose logs -f caddy
```

常见原因：

1. 域名没有解析到服务器 IP。
2. 80 / 443 端口没放行。
3. 服务器有别的 Nginx/Apache 占用 80/443。
4. 云厂商安全组没放行。
5. 套了 CDN，回源或证书模式配置不对。

确认端口：

```bash
sudo ss -lntp | grep -E ':80|:443'
```

重启 Caddy：

```bash
docker compose restart caddy
```

## 14. 换域名

1. 新域名解析到服务器 IP。
2. 修改 `.env`：

```text
NEXT_PUBLIC_SERVER_URL=https://新域名
SITE_DOMAIN=新域名
```

3. 重建并重启：

```bash
docker compose up -d --build
docker compose restart caddy
```

4. 后台检查站点设置里的链接和备案信息。

## 15. 常见问题

### 后台打不开 / 白屏

```bash
docker compose logs -f web
```

确认 `(payload)/layout.tsx` 顶部有：

```ts
import '@payloadcms/next/css'
```

### 图片上传后 404

确认 `xiaoyao_media` 卷挂载正常：

```bash
docker compose exec web ls -la public/media
```

### 数据库锁住

个人站写入很少，一般不会遇到。避免多个容器同时写同一个 SQLite 文件。

### 修改了 collections 但报错

本地执行：

```bash
npm run generate:types
npm run generate:importmap
npm run build
```

### 忘记管理员密码

如果还能登录其他管理员，直接在后台改。如果完全进不去，可以在服务器上用 Payload API 或临时脚本重置；操作前先备份数据库。

## 16. 上线检查清单

- [ ] 域名已备案并解析到服务器
- [ ] 80 / 443 端口已放行
- [ ] `.env` 已改强密码和随机 `PAYLOAD_SECRET`
- [ ] `NEXT_PUBLIC_SERVER_URL` 和 `SITE_DOMAIN` 正确
- [ ] `docker compose config` 无示例值
- [ ] `docker compose up -d` 成功
- [ ] `/api/health` 返回 200
- [ ] `/admin` 可登录
- [ ] 如本次更新含新增集合/字段，已在本地 `migrate:create` 并提交迁移文件，容器启动日志里 `migrate` 无报错
- [ ] 已修改管理员密码
- [ ] 已填写 ICP / 公安备案号
- [ ] 首页、工具、文章、提示词移动端正常
- [ ] 公网写入返回 403
- [ ] 已做第一次数据库和图片备份
- [ ] 隐私政策、免责声明、关于页可访问

## 17. 小主机资源优化（2G 内存 / 50G 磁盘）

### 17.1 镜像体积

Dockerfile 采用四阶段构建，运行镜像**只带生产依赖**（`npm ci --omit=dev`），
Tailwind、@types 等 devDependencies 不进最终镜像（约省 25MB；
TypeScript 是 Payload 的 peerDependency，两种方式都必需带上）。

对 50G 磁盘来说，**真正的空间大头不是单个镜像（约 1GB），而是每次重建遗留的
悬空镜像和构建缓存**——按 17.2 定期清理比缩小镜像本身更有效。

查看当前镜像体积：

```bash
docker images xiaoyao-site
```

### 17.2 每次更新后的磁盘清理

重建镜像会留下旧的无标签（dangling）镜像，50G 磁盘要定期清：

```bash
# 删除悬空镜像（不影响正在运行的容器）
docker image prune -f

# 清理构建缓存（下次 build 会变慢，偶尔执行即可）
docker builder prune -f

# 查看磁盘占用分布
docker system df
```

### 17.3 2G 内主机上构建：先加 swap

在 2G 内存的服务器上直接 `docker compose build`，`next build` 阶段内存峰值较高，
可能被 OOM killer 杀掉（表现为 build 卡住后突然退出、`Killed` 字样）。先加 2G swap：

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h   # 确认 Swap 一栏生效
```

swap 放在普通云盘上速度较慢，但只影响构建速度，不影响线上运行性能。
若主机有独立数据盘，把 `/swapfile` 放到数据盘上更好。

除 swap 外，构建脚本本身也已做了针对性优化。若仍遇到 OOM，按下面顺序排查/调优：

1. **先看是哪一步挂的**：`next build` 的 `Generating static pages` 阶段最吃内存，Dockerfile 已通过 `enablePrerenderSourceMaps: false` + 单 worker 压制；若日志显示编译（Compiling）阶段就被杀，多半是整体内存不足，优先加 swap / 换大内存机器构建。
2. **下调构建期 Node 堆**：`NODE_HEAP_MB=640 docker compose build web`（或写进 `.env`）。堆上限越低，越早触发 GC、峰值 RSS 越小；但过低会报 `JavaScript heap out of memory`，此时再回调到 768/896。
3. **确认没被并行任务叠加**：构建期间不要同时跑 `docker compose up`、备份容器或其他服务；`prod-deps` 阶段与 `next build` 是串行执行的。
4. **兜底方案**：在内存更大的机器或 CI 上 `docker compose build web`，`docker save` 导出镜像或推到镜像仓库，再到服务器 `docker load`/`docker pull`，服务器只负责运行，完全绕开构建内存瓶颈。

### 17.4 运行时内存参考

正常运行占用大致为：web（Node + Payload + SQLite）约 400~600MB，Caddy 约 30~50MB，
2G 内存足够。SQLite 已配置 WAL + busyTimeout，低流量个人站不会成为瓶颈。

如需防止内存异常增长拖垮主机，可在 `docker-compose.yml` 的 `web` 服务加软限制：

```yaml
    mem_limit: 1g
```

> `mem_limit` 是 compose v2 支持的简写形式；加了限制后 Node 进程超限时容器会重启，
> 建议配合 `restart: unless-stopped` 使用（当前已配置）。
