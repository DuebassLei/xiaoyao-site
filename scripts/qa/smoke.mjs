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

const publicWrite = await fetch(base + '/api/tools', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'smoke', slug: 'smoke-test', tagline: 'test', website: 'https://example.com', category: 1 }),
})
const writeBlocked = publicWrite.status === 403
if (!writeBlocked) failed += 1
console.log(`${writeBlocked ? 'PASS' : 'FAIL'} ${publicWrite.status} public write blocked`)

if (failed > 0) {
  console.error(`\n${failed} check(s) failed`)
  process.exit(1)
}

console.log('\nAll smoke checks passed')
