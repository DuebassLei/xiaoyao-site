import path from 'path'
import { fileURLToPath } from 'url'
import { buildConfig } from 'payload'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { zh } from '@payloadcms/translations/languages/zh'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Categories } from './collections/Categories'
import { Tags } from './collections/Tags'
import { Tools } from './collections/Tools'
import { Articles } from './collections/Articles'
import { Prompts } from './collections/Prompts'
import { Works } from './collections/Works'
import { Pages } from './collections/Pages'
import { SiteSettings } from './globals/SiteSettings'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000',
  admin: {
    user: Users.slug,
    components: {
      graphics: {
        Logo: '/components/admin/Logo#AdminLogo',
        Icon: '/components/admin/Icon#AdminIcon',
      },
    },
    importMap: { baseDir: path.resolve(dirname) },
    meta: {
      titleSuffix: ' · 小钥的小站',
      description: '小钥的小站内容管理后台',
    },
  },
  i18n: {
    supportedLanguages: { zh },
  },
  collections: [Tools, Categories, Tags, Articles, Prompts, Works, Pages, Media, Users],
  globals: [SiteSettings],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || 'dev-secret',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: sqliteAdapter({
    client: {
      url: process.env.DATABASE_URI || 'file:./data/payload.db',
    },
    push: process.env.NODE_ENV !== 'production',
  }),
  sharp,
})
