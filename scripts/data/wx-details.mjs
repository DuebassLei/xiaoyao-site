// 逐篇抓详情：读指定目录 list.json，抓正文+封面，断点续抓
import fs from 'fs'

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36 NetType/WIFI MicroMessenger/7.0.20.1781(0x6700143B) WindowsWechat(0x63090a13) UnifiedPCWindowsWechat(0xf2542035) XWEB/26134 Flue'
const outDir = process.argv[2] || 'D:/aicode/tmp_zhuqushuju'
const list = JSON.parse(fs.readFileSync(`${outDir}/list.json`, 'utf8'))

function extract(html) {
  const start = html.indexOf('id="js_content"')
  if (start === -1) return ''
  const open = html.indexOf('>', start) + 1
  const endMark = html.indexOf('js_tags_preview', open)
  const end = endMark > open ? endMark : html.indexOf('rich_media_area_extra', open)
  const contentHtml = end > open ? html.slice(open, end) : ''
  return contentHtml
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

let done = 0
let fail = 0
for (const it of list) {
  const base = `${it.publishTimestamp || 0}_${(it.title || 'untitled').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60)}`
  const jsonPath = `${outDir}/articles/${base}.json`
  if (fs.existsSync(jsonPath)) { done++; continue }
  try {
    const res = await fetch(it.url, { headers: { 'User-Agent': UA }, redirect: 'follow' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const html = await res.text()
    const nickname = html.match(/var nickname = htmlDecode\("([^"]*)"\)/)?.[1] || ''
    const contentText = extract(html)
    const article = {
      title: it.title, url: it.url, account: nickname || it.title,
      description: it.digest, cover: it.cover,
      publishTime: it.publishTime, publishTimestamp: it.publishTimestamp,
      wordCount: contentText.length, contentText,
    }
    fs.mkdirSync(`${outDir}/articles`, { recursive: true })
    fs.writeFileSync(jsonPath, JSON.stringify(article, null, 2), 'utf8')
    if (it.cover) {
      const coverPath = `${outDir}/articles/${base}_cover.jpg`
      if (!fs.existsSync(coverPath)) {
        try {
          const imgRes = await fetch(it.cover, { headers: { 'User-Agent': UA, Referer: 'https://mp.weixin.qq.com/' } })
          if (imgRes.ok) fs.writeFileSync(coverPath, Buffer.from(await imgRes.arrayBuffer()))
        } catch {}
      }
    }
    done++
    console.log(`[${done + fail}/${list.length}] OK: ${it.title} (${contentText.length} 字)`)
  } catch (e) {
    fail++
    console.error(`[${done + fail}/${list.length}] FAIL: ${it.title} -> ${e.message}`)
  }
  await new Promise((r) => setTimeout(r, 1200))
}
console.log(`完成：成功 ${done}，失败 ${fail}`)
