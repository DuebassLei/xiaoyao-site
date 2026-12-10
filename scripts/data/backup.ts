// SQLite 在线一致性备份：VACUUM INTO 生成快照（自动包含 WAL 内容，无需停机），
// 随后 checkpoint 主库 WAL。保留最近 KEEP 份，其余自动清理。
// 用法：npm run db:backup   （Docker 中由 sidecar/cron 定时调用）
import 'dotenv/config'
import { createClient } from '@libsql/client'
import fs from 'fs'
import path from 'path'

const KEEP = Number(process.env.BACKUP_KEEP || 7)

const rawUri = process.env.DATABASE_URI || 'file:./data/payload.db'
// libsql 客户端要求 file: URI 为绝对路径
const dbPath = rawUri.startsWith('file:')
  ? path.resolve(rawUri.slice(5))
  : path.resolve(rawUri)

if (!fs.existsSync(dbPath)) {
  console.error(`数据库不存在：${dbPath}`)
  process.exit(1)
}

const backupDir = process.env.BACKUP_DIR || path.join(process.cwd(), 'backups', 'db')
fs.mkdirSync(backupDir, { recursive: true })

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const target = path.join(backupDir, `payload-${stamp}.db`)

const client = createClient({ url: `file:${dbPath}` })

// VACUUM INTO 输出紧凑快照，等价于 sqlite3 .backup，且对并发读安全
// 路径统一为正斜杠，并转义 SQL 中的单引号
const safePath = target.split("\\").join("/").split("'").join("''")
await client.execute(`VACUUM INTO '${safePath}'`)
// 顺手截断 WAL，避免 -wal 文件无限增长
await client.execute('PRAGMA wal_checkpoint(TRUNCATE)')
client.close()

const size = (fs.statSync(target).size / 1024 / 1024).toFixed(2)

// 清理旧备份，只保留最近 KEEP 份
const files = fs.readdirSync(backupDir)
  .filter(f => f.startsWith('payload-') && f.endsWith('.db'))
  .sort()
for (const old of files.slice(0, Math.max(files.length - KEEP, 0))) {
  fs.unlinkSync(path.join(backupDir, old))
  console.log(`已清理旧备份：${old}`)
}

console.log(`备份完成：${target}（${size} MB）`)
