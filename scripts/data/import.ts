import 'dotenv/config'
import fs from 'fs/promises'
import path from 'path'
import { execFile } from 'child_process'
import { promisify } from 'util'
import type { CollectionSlug, GlobalSlug, Where } from 'payload'

const execFileAsync = promisify(execFile)

// 与 seed 一致：切到 development 让 Payload 自动建表，空库也能直接导入
Object.assign(process.env, { NODE_ENV: 'development' })

const { getPayload } = await import('payload')
const { default: config } = await import('../../src/payload.config')
const payload = await getPayload({ config })

type RelationTarget = 'media' | 'categories' | 'tags'

// 关系字段 → 目标集合，导入时把旧 id 换成新库里的 id
const RELATION_FIELDS: Record<string, RelationTarget> = {
  logo: 'media',
  cover: 'media',
  gallery: 'media',
  exampleImage: 'media',
  qrImage: 'media',
  category: 'categories',
  tags: 'tags',
}

// media 必须先导入，其余按依赖顺序
const IMPORT_ORDER: Exclude<CollectionSlug, 'users'>[] = [
  'media',
  'categories',
  'tags',
  'tools',
  'articles',
  'prompts',
  'works',
  'pages',
]

const UPSERT_KEY: Partial<Record<CollectionSlug, string>> = {
  categories: 'slug',
  tags: 'slug',
  tools: 'slug',
  articles: 'slug',
  prompts: 'slug',
  works: 'slug',
  pages: 'slug',
}

const GLOBALS: GlobalSlug[] = ['site-settings']

const maps: Record<RelationTarget, Map<number, number>> = {
  media: new Map(),
  categories: new Map(),
  tags: new Map(),
}

const stats = { created: 0, updated: 0, skipped: 0 }
const problems: string[] = []

function idOf(value: unknown): number | null {
  if (typeof value === 'number') return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    return typeof id === 'number' ? id : null
  }
  return null
}

function remapRelations(doc: Record<string, unknown>) {
  for (const [field, target] of Object.entries(RELATION_FIELDS)) {
    if (!(field in doc)) continue
    const value = doc[field]
    if (value === null || value === undefined) continue

    const map = maps[target]
    if (Array.isArray(value)) {
      doc[field] = value
        .map((item) => idOf(item))
        .map((id) => (id === null ? null : map.get(id) ?? null))
        .filter((id): id is number => typeof id === 'number')
    } else {
      const id = idOf(value)
      doc[field] = id === null ? null : map.get(id) ?? null
    }
  }

  delete doc.id
  delete doc.createdAt
  delete doc.updatedAt
  delete doc.globalType
}

async function readCollection(sourceDir: string, collection: string): Promise<Record<string, unknown>[]> {
  const file = path.join(sourceDir, 'collections', `${collection}.json`)
  try {
    const raw = JSON.parse(await fs.readFile(file, 'utf8')) as { docs?: Record<string, unknown>[] }
    return raw.docs ?? []
  } catch {
    return []
  }
}

async function importMedia(sourceDir: string, docs: Record<string, unknown>[]) {
  let imported = 0
  let reused = 0

  for (const doc of docs) {
    const filename = String(doc.filename ?? '')
    if (!filename) {
      stats.skipped += 1
      continue
    }

    const existing = await payload.find({
      collection: 'media',
      where: { filename: { equals: filename } },
      limit: 1,
      overrideAccess: true,
    })

    if (existing.docs[0]) {
      maps.media.set(Number(doc.id), existing.docs[0].id)
      reused += 1
      continue
    }

    const filePath = path.join(sourceDir, 'media', filename)
    try {
      await fs.access(filePath)
    } catch {
      problems.push(`图片文件缺失，已跳过：${filename}`)
      stats.skipped += 1
      continue
    }

    try {
      const media = await payload.create({
        collection: 'media',
        data: { alt: (doc.alt as string) ?? undefined, caption: (doc.caption as string) ?? undefined },
        filePath,
        overrideAccess: true,
      })
      maps.media.set(Number(doc.id), media.id)
      stats.created += 1
      imported += 1
    } catch (error) {
      problems.push(`图片导入失败 ${filename}: ${(error as Error).message}`)
      stats.skipped += 1
    }
  }
  console.log(`图片：新导入 ${imported}，已存在 ${reused}`)
}

async function importCollection(collection: CollectionSlug, docs: Record<string, unknown>[]) {
  const key = UPSERT_KEY[collection]
  if (!key) return

  let created = 0
  let updated = 0

  for (const source of docs) {
    const data = { ...source }
    const keyValue = data[key]
    remapRelations(data)

    if (keyValue === undefined || keyValue === null || keyValue === '') {
      problems.push(`${collection} 有一条记录缺少 ${key}，已跳过`)
      stats.skipped += 1
      continue
    }

    const where = { [key]: { equals: keyValue } } as Where

    try {
      const existing = await payload.find({ collection, where, limit: 1, overrideAccess: true })
      const saved = existing.docs[0]
        ? await payload.update({ collection, id: existing.docs[0].id as number, data: data as never, overrideAccess: true })
        : await payload.create({ collection, data: data as never, overrideAccess: true })

      if (existing.docs[0]) {
        stats.updated += 1
        updated += 1
      } else {
        stats.created += 1
        created += 1
      }

      if (collection === 'categories') maps.categories.set(Number(source.id), saved.id)
      if (collection === 'tags') maps.tags.set(Number(source.id), saved.id)
    } catch (error) {
      problems.push(`${collection} 导入失败（${String(keyValue)}）：${(error as Error).message}`)
      stats.skipped += 1
    }
  }

  console.log(`${collection}: 新增 ${created}，更新 ${updated}`)
}

async function importGlobals(sourceDir: string) {
  for (const slug of GLOBALS) {
    const file = path.join(sourceDir, 'globals', `${slug}.json`)
    let raw: { doc?: Record<string, unknown> }
    try {
      raw = JSON.parse(await fs.readFile(file, 'utf8'))
    } catch {
      continue
    }
    if (!raw.doc) continue

    const data = { ...raw.doc }
    remapRelations(data)

    try {
      await payload.updateGlobal({ slug, data: data as never, overrideAccess: true })
      console.log(`全局配置 ${slug}: 已恢复`)
    } catch (error) {
      problems.push(`${slug} 恢复失败：${(error as Error).message}`)
    }
  }
}

async function main() {
  const input = process.argv[2]
  if (!input) {
    console.error('用法: npm run data:import -- backups/export-20261202-160000')
    process.exit(1)
  }

  let sourceDir = path.resolve(process.cwd(), input)
  const stat = await fs.stat(sourceDir).catch(() => null)
  if (!stat) {
    console.error(`找不到路径：${input}`)
    process.exit(1)
  }

  let tempDir: string | null = null
  if (stat.isFile()) {
    // 临时目录放在归档同目录，全部用相对路径调用 tar：
    // Git Bash 的 tar 会把 Windows 绝对路径里的盘符冒号当成 host:path 处理
    const archiveDir = path.dirname(sourceDir)
    tempDir = path.join(archiveDir, `.tmp-import-${Date.now()}`)
    await fs.mkdir(tempDir, { recursive: true })
    await execFileAsync('tar', ['-xzf', path.basename(sourceDir), '-C', path.basename(tempDir)], { cwd: archiveDir })
    sourceDir = tempDir
    console.log(`已解压到临时目录：${path.relative(process.cwd(), tempDir)}`)
  }

  console.log(`从 ${sourceDir} 导入`)

  // media 先建 id 映射，后面的内容才能正确关联
  await importMedia(sourceDir, await readCollection(sourceDir, 'media'))

  for (const collection of IMPORT_ORDER) {
    if (collection === 'media') continue
    const docs = await readCollection(sourceDir, collection)
    if (docs.length === 0) continue
    await importCollection(collection, docs)
  }

  await importGlobals(sourceDir)

  if (tempDir) await fs.rm(tempDir, { recursive: true, force: true })

  console.log(`\n导入完成：新增 ${stats.created}，更新 ${stats.updated}，跳过 ${stats.skipped}`)
  if (problems.length > 0) {
    console.log(`\n需要留意 ${problems.length} 项：`)
    problems.forEach((item) => console.log(`- ${item}`))
  }
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
