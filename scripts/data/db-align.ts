/**
 * 数据库结构对齐（drift 检查 + 安全补齐）
 *
 * 用途：拿最新的 migration snapshot 当「期望结构」，对比当前数据库，
 * 补齐缺失的列和索引。典型场景：老库落后于代码（缺列导致 no such column），
 * 又不想用 drizzle push（它在 SQLite 上靠重建表实现，列/索引都不幂等）。
 *
 * 只做加法：不加表、不删列、不改类型，这些一律只报告，交给人判断。
 *
 * 用法：
 *   npm run db:align              # 只报告
 *   npm run db:align -- --fix     # 执行可安全自动化的补齐
 *
 * 指定库：DATABASE_URI="file:./data/payload.db" npm run db:align
 */
import 'dotenv/config'
import fs from 'fs'
import path from 'path'
import { createClient } from '@libsql/client'

const FIX = process.argv.includes('--fix')
const dir = path.resolve(process.cwd(), 'src/migrations')

const snapshots = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
if (!snapshots.length) {
  console.error('src/migrations 下没有 snapshot，先跑 npm run migrate:create')
  process.exit(1)
}

const snapshotName = snapshots[snapshots.length - 1]
const snapshot = JSON.parse(fs.readFileSync(path.join(dir, snapshotName), 'utf8'))

const url = process.env.DATABASE_URI || 'file:./data/payload.db'
const db = createClient({ url })
const q = async (sql: string) => (await db.execute(sql)).rows

console.log('数据库  :', url)
console.log('期望结构:', snapshotName)

const existingTables = (
  await q("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
).map((r) => String(r.name))
const existingIndexes = (
  await q("SELECT name FROM sqlite_master WHERE type='index' AND sql IS NOT NULL")
).map((r) => String(r.name))

const autoFix: string[] = []
const manual: string[] = []

for (const [tableName, table] of Object.entries(snapshot.tables as Record<string, any>)) {
  if (!existingTables.includes(tableName)) {
    manual.push(`缺表 ${tableName}（整表缺失，需人工建表或确认是否新集合）`)
    continue
  }

  const currentCols = (
    await q("SELECT name FROM pragma_table_info('" + tableName + "')")
  ).map((r) => String(r.name))

  for (const [colName, col] of Object.entries(table.columns as Record<string, any>)) {
    if (currentCols.includes(colName)) continue

    const isExpressionDefault = col.default !== undefined && String(col.default).includes('(')
    if (col.notNull && (col.default === undefined || isExpressionDefault)) {
      manual.push(
        `缺列 ${tableName}.${colName}（NOT NULL 且无可用常量默认值，需人工加列并回填）`,
      )
      continue
    }

    let ddl = `ALTER TABLE "${tableName}" ADD COLUMN "${colName}" ${col.type}`
    if (col.default !== undefined) ddl += ` DEFAULT ${col.default}`
    if (col.notNull) ddl += ' NOT NULL'
    autoFix.push(ddl + ';')
  }

  for (const [indexName, index] of Object.entries((table.indexes ?? {}) as Record<string, any>)) {
    if (existingIndexes.includes(indexName)) continue
    const cols = (index.columns as string[]).map((c) => `"${c}"`).join(', ')
    const unique = index.isUnique ? 'UNIQUE ' : ''
    autoFix.push(`CREATE ${unique}INDEX "${indexName}" ON "${tableName}" (${cols});`)
  }
}

if (!autoFix.length && !manual.length) {
  console.log('\n结构与代码一致，无需处理')
  await db.close()
  process.exit(0)
}

if (autoFix.length) {
  console.log(`\n可自动补齐 ${autoFix.length} 项：`)
  for (const sql of autoFix) console.log('  ' + sql)
}
if (manual.length) {
  console.log(`\n需人工处理 ${manual.length} 项：`)
  for (const item of manual) console.log('  ' + item)
}

if (!FIX) {
  console.log('\n只报告模式，加 --fix 执行自动补齐')
  await db.close()
  process.exit(0)
}

if (!autoFix.length) {
  await db.close()
  process.exit(0)
}

let ok = 0
let failed = 0
for (const sql of autoFix) {
  try {
    await db.execute(sql)
    ok++
  } catch (err) {
    failed++
    console.error('  失败:', sql, '->', err instanceof Error ? err.message : err)
  }
}
console.log(`\n补齐完成：成功 ${ok} 项，失败 ${failed} 项`)
await db.close()
