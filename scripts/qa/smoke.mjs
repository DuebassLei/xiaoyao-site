const base = (process.env.BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '')

const routes = [
  '/',
  '/tools',
  '/tools/deepseek',
  '/articles',
  '/articles/four-steps-to-clear-prompts',
  '/prompts',
  '/prompts/article-summary',
  '/works',
  '/works/xiaoyao-site',
  '/search?q=AI',
  '/about',
  '/privacy',
  '/disclaimer',
  '/api/health',
  '/feed.xml',
  '/sitemap.xml',
  '/robots.txt',
  '/admin',
]

let failed = 0

for (const route of routes) {
  const response = await fetch(base + route)
  const ok = response.status === 200
  if (!ok) failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'} ${response.status} ${route}`)
}

// RSS 内容断言：必须是合法 XML 且包含 channel 与至少一个 item
const feed = await fetch(base + '/feed.xml')
const feedText = await feed.text()
const feedOk = feed.status === 200 && feedText.includes('<rss') && feedText.includes('<item>')
if (!feedOk) failed += 1
console.log(`${feedOk ? 'PASS' : 'FAIL'} feed.xml contains rss channel + items`)

// 文章详情页 JSON-LD 结构化数据
const articlePage = await fetch(base + '/articles/four-steps-to-clear-prompts')
const articleHtml = await articlePage.text()
const jsonLdOk = articleHtml.includes('application/ld+json') && articleHtml.includes('schema.org')
if (!jsonLdOk) failed += 1
console.log(`${jsonLdOk ? 'PASS' : 'FAIL'} article page has JSON-LD structured data`)

// 文章详情页 OG 标签（分享卡）
const ogOk = articleHtml.includes('og:title') && articleHtml.includes('og:type')
if (!ogOk) failed += 1
console.log(`${ogOk ? 'PASS' : 'FAIL'} article page has openGraph tags`)

// 未授权写操作必须被拒绝
const publicWrite = await fetch(base + '/api/tools', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'smoke', slug: 'smoke-test', tagline: 'test', website: 'https://example.com', category: 1 }),
})
const writeBlocked = publicWrite.status === 403
if (!writeBlocked) failed += 1
console.log(`${writeBlocked ? 'PASS' : 'FAIL'} ${publicWrite.status} public write blocked`)

// 未登录不能注册管理员（即使系统已初始化）——回归上次安全修复
const userCreate = await fetch(base + '/api/users', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'intruder@example.com', password: 'attack-123456' }),
})
const createBlocked = userCreate.status === 403 || userCreate.status === 401 || userCreate.status === 400
if (!createBlocked) failed += 1
console.log(`${createBlocked ? 'PASS' : 'FAIL'} ${userCreate.status} anonymous user creation blocked`)

// 阅读计数接口：POST 不存在的 slug 应 404，存在的不应 5xx
const viewMiss = await fetch(base + '/api/articles/__no_such__/view', { method: 'POST' })
const viewMissOk = viewMiss.status === 404
if (!viewMissOk) failed += 1
console.log(`${viewMissOk ? 'PASS' : 'FAIL'} ${viewMiss.status} view counter 404 on unknown slug`)

// revalidate 路由没有密钥必须 401
const revalidateBlocked = await fetch(base + '/api/revalidate', { method: 'POST' })
const revalidateOk = revalidateBlocked.status === 401
if (!revalidateOk) failed += 1
console.log(`${revalidateOk ? 'PASS' : 'FAIL'} ${revalidateBlocked.status} revalidate without secret blocked`)

if (failed > 0) {
  console.error(`\n${failed} check(s) failed`)
  process.exit(1)
}

console.log('\nAll smoke checks passed')
