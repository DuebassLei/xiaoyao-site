/**
 * npm run migrate 的统一入口
 *
 * 1. 清掉 payload_migrations 里 batch = -1 的 dev 标记。
 *    drizzle push 和 payload migrate:create 都会写这条记录；只要它还在，
 *    payload migrate 就会弹「data loss will occur」确认框，容器里必然卡死。
 * 2. 执行 payload migrate（幂等，无待执行迁移时几秒结束）。
 */
import 'dotenv/config'
import path from 'path'
import { spawn } from 'child_process'
import { createClient } from '@libsql/client'

const url = process.env.DATABASE_URI || 'file:./data/payload.db'

try {
  const db = createClient({ url })
  const table = await db.execute(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='payload_migrations'",
  )
  if (table.rows.length) {
    const cleaned = await db.execute('DELETE FROM payload_migrations WHERE batch = -1')
    if (cleaned.rowsAffected) {
      console.log(`[migrate] 已清除 dev 标记 ${cleaned.rowsAffected} 条`)
    }
  }
  db.close()
} catch (err) {
  // 空库 / 只读挂载等场景不应该阻断迁移本身
  console.warn('[migrate] 预清理跳过：', err instanceof Error ? err.message : err)
}

const bin = path.resolve('node_modules/payload/bin.js')
const child = spawn(process.execPath, [bin, 'migrate'], { stdio: 'inherit' })
child.on('close', (code) => process.exit(code ?? 1))
