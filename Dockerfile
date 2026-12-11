# 基础镜像锁定到具体补丁版本，避免浮动 tag 每次解析出不同镜像。
# 升级 Node 时只改这一处（也可 --build-arg NODE_IMAGE=... 临时覆盖）。
ARG NODE_IMAGE=node:24.23.0-bookworm-slim

FROM ${NODE_IMAGE} AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM ${NODE_IMAGE} AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# 公共站点地址会被 Next.js 写入静态产物；Compose 在构建时传入真实域名。
ARG NEXT_PUBLIC_SERVER_URL=http://localhost:3000
# 构建期 Node 堆上限（MB），可在 2G 主机上按需下调；出现 “JavaScript heap out of memory” 时再上调。
ARG NODE_HEAP_MB=768
# 内存控制三件套：
#  1) --max-old-space-size 限制 Node 老生代堆，强制更早 GC，避免 RSS 一路涨到宿主机 OOM；
#  2) --max-semi-space-size 压小新生代，进一步降低峰值内存；
#  3) RAYON_NUM_THREADS / UV_THREADPOOL_SIZE 压住 Turbopack(Rust) 与 libuv 的并行线程数；
#  配合 next.config 的 DOCKER_LOW_MEMORY_BUILD（单 worker + 关闭预渲染 source map）。
# ISR 页面在 build 时预渲染并读取 SQLite：先建 data 目录并跑迁移建全表（空数据），
# 否则 libsql 报 ConnectionFailed(...: 14)。真实内容由运行时 ISR / revalidate 刷新。
RUN mkdir -p data && \
    PAYLOAD_SECRET=build-time-placeholder \
    DATABASE_URI=file:./data/payload.db \
    npm run migrate
# 构建时只使用占位密钥，运行时由 Compose 注入真实密钥。
RUN NODE_OPTIONS="--max-old-space-size=${NODE_HEAP_MB} --max-semi-space-size=16" \
    DOCKER_LOW_MEMORY_BUILD=1 \
    RAYON_NUM_THREADS=1 \
    UV_THREADPOOL_SIZE=2 \
    PAYLOAD_SECRET=build-time-placeholder \
    NEXT_PUBLIC_SERVER_URL="$NEXT_PUBLIC_SERVER_URL" \
    DATABASE_URI=file:./data/payload.db \
    npm run build

# 生产依赖单独装一份（不含 devDependencies），runner 只带运行时真正需要的包
# 依赖安装阶段串行执行，避免 BuildKit 同时跑两次 npm ci。
FROM builder AS prod-deps
RUN rm -rf node_modules
RUN npm ci --omit=dev --no-audit --no-fund

FROM ${NODE_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN groupadd -r nodejs && useradd -r -g nodejs nextjs
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nodejs /app/package-lock.json ./package-lock.json
COPY --from=prod-deps --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/src ./src
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts
COPY --from=builder --chown=nextjs:nodejs /app/next.config.mjs ./next.config.mjs
COPY --from=builder --chown=nextjs:nodejs /app/tsconfig.json ./tsconfig.json
COPY --from=builder --chown=nextjs:nodejs /app/postcss.config.mjs ./postcss.config.mjs
# 只给运行时真正需要写入的目录授权（数据库、上传图片），避免对 node_modules 做递归 chown
RUN mkdir -p /app/data /app/public/media /app/backups && chown nextjs:nodejs /app/data /app/public/media /app/backups
USER nextjs
EXPOSE 3000
# 启动前先执行 migrations（幂等；无待执行迁移时几秒结束）。
# 迁移失败则不启动，避免结构不一致的库对外提供服务。
CMD ["sh", "-c", "npm run migrate && npm start"]
