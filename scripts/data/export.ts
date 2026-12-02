import 'dotenv/config'
import fs from 'fs/promises'
import path from 'path'
import { execFile } from 'child_process'
import { promisify } from 'util'
import type { CollectionSlug, GlobalSlug } from 'payload'

const execFileAsync = promisify(execFile)

// 与 seed 一致：切到 development 让 Payload 自动建表，空库也能直接导入
Object.assign(process.env, { NODE_ENV: 'development' })

const { getPayload } = await import('payload')
const { default: config } = await import('../../src/payload.config')
const payload = await getPayload({ config })

const COLLECTIONS: CollectionSlug[] = ['categories', 'tags', 'media', 'tools', 'articles', 'prompts', 'works', 'pages']
const GLOBALS: GlobalSlug[] = ['site-settings']

const now = new Date()
const pad = (value: number) => String(value).padStart(2, '0')
const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`

const root = path.resolve(process.cwd(), 'backups', `export-${stamp}`)
const mediaSource = path.resolve(process.cwd(), 'public', 'media')

async function exportCollections() {
  await fs.mkdir(path.join(root, 'collections'), { recursive: true })
  const summary: { slug: string; count: number }[] = []

  for (const collection of COLLECTIONS) {
    const result = await payload.find({
      collection,
      depth: 0,
      pagination: false,
      overrideAccess: true,
    })
    await fs.writeFile(
      path.join(root, 'collections', `${collection}.json`),
      JSON.stringify({ collection, docs: result.docs }, null, 2),
      'utf8',
    )
    summary.push({ slug: collection, count: result.docs.length })
    console.log(`导出 ${collection}: ${result.docs.length} 条`)
  }

  return summary
}

async function exportGlobals() {
  await fs.mkdir(path.join(root, 'globals'), { recursive: true })
  for (const slug of GLOBALS) {
    const doc = await payload.findGlobal({ slug, depth: 0, overrideAccess: true })
    await fs.writeFile(path.join(root, 'globals', `${slug}.json`), JSON.stringify({ slug, doc }, null, 2), 'utf8')
    console.log(`导出全局配置 ${slug}`)
  }
}

async function exportMediaFiles() {
  const target = path.join(root, 'media')
  await fs.mkdir(target, { recursive: true })

  let files: string[] = []
  try {
    files = await fs.readdir(mediaSource)
  } catch {
    console.log('没有 public/media 目录，跳过图片复制')
    return 0
  }

  let copied = 0
  for (const file of files) {
    const source = path.join(mediaSource, file)
    const stat = await fs.stat(source)
    if (!stat.isFile()) continue
    await fs.copyFile(source, path.join(target, file))
    copied += 1
  }
  console.log(`复制图片文件: ${copied} 个`)
  return copied
}

async function pack() {
  // Windows 上 tar 会把 D:\... 当成 host:path，所以用 cwd + 相对文件名
  const parentDir = path.dirname(root)
  const dirName = path.basename(root)
  const archiveName = `${dirName}.tar.gz`
  const archive = path.join(parentDir, archiveName)

  try {
    await execFileAsync('tar', ['-czf', archiveName, '-C', dirName, '.'], { cwd: parentDir })
    console.log(`已打包: ${path.relative(process.cwd(), archive)}`)
    return archive
  } catch (error) {
    console.warn('打包失败（系统可能没有 tar），保留目录即可直接导入：', (error as Error).message)
    return null
  }
}

async function main() {
  console.log(`导出到 ${path.relative(process.cwd(), root)}`)
  await fs.mkdir(root, { recursive: true })

  const collections = await exportCollections()
  await exportGlobals()
  const mediaFiles = await exportMediaFiles()

  await fs.writeFile(
    path.join(root, 'meta.json'),
    JSON.stringify(
      {
        formatVersion: 1,
        exportedAt: new Date().toISOString(),
        collections,
        globals: GLOBALS,
        mediaFiles,
      },
      null,
      2,
    ),
    'utf8',
  )

  await pack()
  console.log('导出完成')
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
