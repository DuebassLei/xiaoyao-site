import 'dotenv/config'

// 生产环境 push: false，新增集合/字段后线上库不会自动同步表结构，
// 用本脚本做一次幂等同步：切到 development 让 Payload 自动 drizzle push，
// 只补齐缺失的表和列，不改动已有数据。
Object.assign(process.env, { NODE_ENV: 'development' })

const { getPayload } = await import('payload')
const { default: config } = await import('../../src/payload.config')
const payload = await getPayload({ config })

// 对每个集合 / 全局做一次轻量读取，确认表结构可用
for (const collection of payload.config.collections ?? []) {
  await payload.find({
    collection: collection.slug,
    limit: 1,
    overrideAccess: true,
  })
  console.log(`collection "${collection.slug}" ok`)
}

for (const global of payload.config.globals ?? []) {
  await payload.findGlobal({ slug: global.slug, overrideAccess: true })
  console.log(`global "${global.slug}" ok`)
}

console.log('schema 同步完成')
process.exit(0)
