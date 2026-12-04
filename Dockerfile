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
RUN npm run build

# 生产依赖单独装一份（不含 devDependencies），runner 只带运行时真正需要的包
FROM ${NODE_IMAGE} AS prod-deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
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
