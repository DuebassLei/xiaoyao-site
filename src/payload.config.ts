import path from 'path'
import { fileURLToPath } from 'url'
import { buildConfig } from 'payload'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { importExportPlugin } from '@payloadcms/plugin-import-export'
import { zh } from '@payloadcms/translations/languages/zh'
import sharp from 'sharp'

import { isAdminOrEditor } from './collections/access'
import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Categories } from './collections/Categories'
import { ResourceCategories } from './collections/ResourceCategories'
import { Resources } from './collections/Resources'
import { Tags } from './collections/Tags'
import { Tools } from './collections/Tools'
import { Articles } from './collections/Articles'
import { Prompts } from './collections/Prompts'
import { Works } from './collections/Works'
import { Pages } from './collections/Pages'
import { StudioPosts } from './collections/StudioPosts'
import { WechatAccounts } from './collections/WechatAccounts'
import { SiteSettings } from './globals/SiteSettings'
import { StudioSettings } from './globals/StudioSettings'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/** PAYLOAD_SECRET 缺失时：生产直接报错，开发回退到 dev-secret 并给出警告。 */
function getRequiredSecret(): string {
  const secret = process.env.PAYLOAD_SECRET
  if (secret) return secret
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'PAYLOAD_SECRET 未设置：生产环境必须提供强随机密钥（生成命令：openssl rand -base64 48）。',
    )
  }
  console.warn('[payload] PAYLOAD_SECRET 未设置，开发环境回退到 dev-secret，切勿用于生产。')
  return 'dev-secret'
}

export default buildConfig({
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000',
  admin: {
    user: Users.slug,
    components: {
      beforeDashboard: ['/components/admin/Dashboard#Dashboard'],
      beforeLogin: ['/components/admin/LoginIntro#LoginIntro'],
      graphics: {
        Logo: '/components/admin/Logo#AdminLogo',
        Icon: '/components/admin/Icon#AdminIcon',
      },
      // 后台自定义视图：五类内容单条/多条导入导出（zip 打包）
      views: {
        ContentTransfer: {
          Component: '/components/admin/ContentTransfer#ContentTransfer',
          path: '/content-transfer',
        },
      },
    },
    importMap: { baseDir: path.resolve(dirname) },
    meta: {
      titleSuffix: ' · 小钥的小站',
      description: '小钥的小站内容管理后台',
      icons: {
        apple: '/logo.png',
        icon: '/logo.png',
        shortcut: '/logo.png',
      },
    },
  },
  i18n: {
    supportedLanguages: { zh },
  },
  collections: [
    ...[Tools, Categories, Tags, Articles, Prompts, Works, Pages, Resources, ResourceCategories, Media].map(
      // 前台内容集合：变更后立即刷新前台 ISR 缓存（失败仅打日志，不影响保存）
      collection => ({
        ...collection,
        hooks: {
          ...collection.hooks,
          afterChange: [
            ...(collection.hooks?.afterChange ?? []),
            async ({ req }: { req: { payload: { logger: { warn: (arg: unknown) => void } } } }) => {
              const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
              try {
                await fetch(`${serverUrl}/api/revalidate`, {
                  method: 'POST',
                  headers: { 'x-revalidate-secret': process.env.PAYLOAD_SECRET || '' },
                })
              } catch (err) {
                req.payload.logger.warn({ err, msg: '前台缓存刷新失败，将等待 ISR 自然过期' })
              }
            },
          ],
        },
      }),
    ),
    StudioPosts,
    WechatAccounts,
    Users,
  ],
  globals: [SiteSettings, StudioSettings],
  plugins: [
    importExportPlugin({
      // 只开放内容集合，账号和图片不参与导入导出
      collections: [
        { slug: 'articles', export: { disableJobsQueue: true }, import: { disableJobsQueue: true } },
        { slug: 'prompts', export: { disableJobsQueue: true }, import: { disableJobsQueue: true } },
        { slug: 'works', export: { disableJobsQueue: true }, import: { disableJobsQueue: true } },
        { slug: 'tools', export: { disableJobsQueue: true }, import: { disableJobsQueue: true } },
        { slug: 'categories', export: { disableJobsQueue: true }, import: { disableJobsQueue: true } },
        { slug: 'tags', export: { disableJobsQueue: true }, import: { disableJobsQueue: true } },
        { slug: 'resources', export: { disableJobsQueue: true }, import: { disableJobsQueue: true } },
        {
          slug: 'resource-categories',
          export: { disableJobsQueue: true },
          import: { disableJobsQueue: true },
        },
        { slug: 'pages', export: { disableJobsQueue: true }, import: { disableJobsQueue: true } },
      ],
      // 插件默认只关闭 update，其余按 Payload 默认公开，导出文件里含草稿，必须收紧到管理员
      overrideExportCollection: ({ collection }) => {
        collection.access = {
          read: isAdminOrEditor,
          create: isAdminOrEditor,
          update: () => false,
          delete: isAdminOrEditor,
        }
        if (typeof collection.upload === 'object') {
          collection.upload = { ...collection.upload, staticDir: path.resolve(process.cwd(), 'data/exports') }
        }
        collection.labels = { singular: '导出文件', plural: '导出文件' }
        collection.admin = { ...collection.admin, group: '数据迁移' }
        return collection
      },
      overrideImportCollection: ({ collection }) => {
        collection.access = {
          read: isAdminOrEditor,
          create: isAdminOrEditor,
          update: () => false,
          delete: isAdminOrEditor,
        }
        if (typeof collection.upload === 'object') {
          collection.upload = { ...collection.upload, staticDir: path.resolve(process.cwd(), 'data/imports') }
        }
        collection.labels = { singular: '导入文件', plural: '导入文件' }
        collection.admin = { ...collection.admin, group: '数据迁移' }
        return collection
      },
    }),
  ],
  editor: lexicalEditor(),
  // 生产环境必须显式提供强随机密钥，缺失则拒绝启动，防止静默回退到弱密钥。
  secret: getRequiredSecret(),
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: sqliteAdapter({
    client: {
      url: process.env.DATABASE_URI || 'file:./data/payload.db',
    },
    // schema 统一由 src/migrations 管理，本地与生产都执行 payload migrate。
    // 关闭 drizzle push：它在 SQLite 上靠「重建表」实现变更，列/索引重建都不幂等，
    // 会在生产库卡在 no such column / index already exists（详见 docs/deploy.md）。
    push: false,
    // SQLite 单文件库被 web 进程和 seed/迁移脚本同时访问时，默认 busyTimeout=0 会立刻抛
    // SQLITE_BUSY: database is locked。给写操作留 15 秒排队时间。
    busyTimeout: 15_000,
    // WAL 模式让读不阻塞写、写不阻塞读，多进程场景必需。
    wal: true,
  }),
  sharp,
})
