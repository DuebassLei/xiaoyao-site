/**
 * 已有数据库接入 migrations 的 baseline 工具
 *
 * 背景：项目早期用 drizzle push 建库，现在切换成 src/migrations 管理。
 * 老库直接跑 payload migrate 会因为表已存在而全部失败，需要先把「基线迁移」
 * 标记成已执行，后续新增的迁移才会按序执行。
 *
 * 用法：
 *   npm run migrate:baseline              # 只检查结构，不写库
 *   npm run migrate:baseline -- --force   # 写入 baseline 标记（幂等）
 *
 * 全新空库不要用本脚本，直接 npm run migrate 即可。
 */
import 'dotenv/config'
import fs from 'fs/promises'
import path from 'path'
import { createClient } from '@libsql/client'

const FORCE = process.argv.includes('--force')
const dir = path.resolve(process.cwd(), 'src/migrations')

const files = (await fs.readdir(dir)).filter((f) => /^\d{8}_\d{6}_.+\.ts$/.test(f)).sort()
if (!files.length) {
  console.error('src/migrations 下没有迁移文件，先跑 npm run migrate:create')
  process.exit(1)
}

const baselineFile = files[0]
const baselineName = baselineFile.replace(/\.ts$/, '')
const body = await fs.readFile(path.join(dir, baselineFile), 'utf8')
const expected = [...body.matchAll(/CREATE TABLE \\`(\w+)\\`/g)]
  .map((m) => m[1])
  .filter((t) => t !== 'payload_migrations')

const url = process.env.DATABASE_URI || 'file:./data/payload.db'
const db = createClient({ url })
const select = async (sql: string) => (await db.execute(sql)).rows
const one = async (sql: string, args: (string | number)[]) => db.execute({ sql, args })

const allTables = (
  await select("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
).map((r) => String(r.name))

console.log('数据库 :', url)
console.log('基线文件:', baselineName)
console.log('基线表数:', expected.length, '/ 库中表数:', allTables.length)

const missing = expected.filter((t) => !allTables.includes(t))
if (missing.length) {
  console.error('\n库里缺少这些基线表：', missing.join(', '))
  console.error('说明结构落后于基线，先补齐再 baseline；若是全新空库，直接 npm run migrate。')
  process.exit(1)
}

const hasMigTable = allTables.includes('payload_migrations')
const applied = hasMigTable
  ? (await select('SELECT name FROM payload_migrations')).map((r) => String(r.name))
  : []

if (!FORCE) {
  console.log('\n结构检查通过，尚未写入标记。确认无误后加 --force 执行。')
  process.exit(0)
}

if (!hasMigTable) {
  await db.execute(`CREATE TABLE IF NOT EXISTS \`payload_migrations\` (
	\`id\` integer PRIMARY KEY NOT NULL,
	\`name\` text,
	\`batch\` numeric,
	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  )`)
  await db.execute(
    'CREATE INDEX IF NOT EXISTS `payload_migrations_updated_at_idx` ON `payload_migrations` (`updated_at`)',
  )
  await db.execute(
    'CREATE INDEX IF NOT EXISTS `payload_migrations_created_at_idx` ON `payload_migrations` (`created_at`)',
  )
  console.log('已创建 payload_migrations 表')
}

// drizzle push 会在 payload_migrations 写一条 batch = -1 的「dev 标记」，
// 它会让后续 payload migrate 每次都弹「data loss will occur」确认框（容器里必卡死）。
// 切到 migrations 后这个标记没有意义，一并清掉。
const cleaned = await db.execute('DELETE FROM payload_migrations WHERE batch = -1')
if (cleaned.rowsAffected) {
  console.log('已清除 push 遗留标记（batch = -1）:', cleaned.rowsAffected, '条')
}

if (applied.includes(baselineName)) {
  console.log('基线已标记，无需重复写入')
  process.exit(0)
}

await one('INSERT INTO payload_migrations (name, batch) VALUES (?, 1)', [baselineName])
console.log('已标记基线已应用:', baselineName)
