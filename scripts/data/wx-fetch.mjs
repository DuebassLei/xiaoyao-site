// 公众号文章抓取工具（已验证 2026-12）
// 用法：node scripts/data/wx-fetch.mjs <文章URL1> [URL2 ...] [输出目录，默认 D:/aicode/tmp_zhuqushuju]
// 输出：每篇文章一个 JSON（元信息+正文纯文本）+ 封面图 + index.json 汇总
// 注意：只能抓文章详情页；公众号"全部文章列表"必须在微信客户端内访问，需抓包获取 key 后才能翻页（见 AGENTS.md 第 8 节）
import fs from 'fs'

const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.49'

const args = process.argv.slice(2)
const outDir = args.length > 1 && !args.at(-1).startsWith('http') ? args.pop() : 'D:/aicode/tmp_zhuqushuju'
const urls = args.filter((a) => a.startsWith('http'))

if (urls.length === 0) {
  console.error('用法: node scripts/data/wx-fetch.mjs <文章URL...> [输出目录]')
  process.exit(1)
}

function m(html, re) {
  const r = html.match(re)
  return r ? r[1] : null
}

async function fetchOne(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const html = await res.text()

  const biz = m(html, /var biz = "([^"]+)"/) || m(/__biz=([A-Za-z0-9=_-]+)/)
  const start = html.indexOf('id="js_content"')
  let contentText = ''
  if (start > -1) {
    const open = html.indexOf('>', start) + 1
    const endMark = html.indexOf('js_tags_preview', open)
    const end = endMark > open ? endMark : html.indexOf('rich_media_area_extra', open)
    const contentHtml = end > open ? html.slice(open, end) : ''
    contentText = contentHtml
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/<style[\s\S]*?<\/style>/g, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|section|li|h[1-6]|blockquote)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }

  const title = m(html, /<meta property="og:title" content="([^"]*)"/) || 'untitled'
  const article = {
    url,
    biz,
    account: m(html, /var nickname = htmlDecode\("([^"]*)"\)/),
    title,
    description: m(html, /<meta property="og:description" content="([^"]*)"/),
    cover: m(html, /<meta property="og:image" content="([^"]*)"/),
    publishTime: m(html, /var createTime = '([^']*)'/),
    publishTimestamp: m(html, /var ct = "(\d+)"/),
    wordCount: contentText.length,
    contentText,
  }

  const ts = article.publishTimestamp || Date.now().toString().slice(0, 10)
  const safeTitle = title.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60)
  const base = `${ts}_${safeTitle}`
  const dir = `${outDir}/articles`
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(`${dir}/${base}.json`, JSON.stringify(article, null, 2), 'utf8')

  if (article.cover) {
    try {
      const imgRes = await fetch(article.cover, { headers: { 'User-Agent': UA, Referer: 'https://mp.weixin.qq.com/' } })
      if (imgRes.ok) fs.writeFileSync(`${dir}/${base}_cover.jpg`, Buffer.from(await imgRes.arrayBuffer()))
    } catch (e) {
      console.warn('封面下载失败:', e.message)
    }
  }
  return article
}

fs.mkdirSync(outDir, { recursive: true })
const results = []
for (const url of urls) {
  try {
    const a = await fetchOne(url)
    console.log(`OK: ${a.title} (${a.wordCount} 字, ${a.publishTime})`)
    results.push({ url, title: a.title, publishTime: a.publishTime, file: a.publishTimestamp })
  } catch (e) {
    console.error(`FAIL: ${url} -> ${e.message}`)
    results.push({ url, error: e.message })
  }
  await new Promise((r) => setTimeout(r, 1500)) // 限速，避免触发风控
}

const indexPath = `${outDir}/index.json`
const index = fs.existsSync(indexPath) ? JSON.parse(fs.readFileSync(indexPath, 'utf8')) : []
for (const r of results) {
  const i = index.findIndex((x) => x.url === r.url)
  if (i > -1) index[i] = { ...index[i], ...r }
  else index.push(r)
}
fs.writeFileSync(indexPath, JSON.stringify(index, null, 2), 'utf8')
console.log(`index.json 已更新，共 ${index.length} 条`)
