// 公众号历史文章列表翻页拉取（需要微信客户端抓包的会话参数）
// 用法：node scripts/data/wx-list.mjs "<完整的 getmsg 请求 URL>" [输出目录，默认 D:/aicode/tmp_zhuqushuju]
//      URL 必须包含 __biz、key、uin、pass_ticket、x5 等全部参数（从 Fiddler/Charles 抓包复制）
// 输出：list.json（全部文章：标题/链接/发布时间/封面/摘要）
// 注意：key 有效期约 20-30 分钟，抓到后尽快运行
import fs from 'fs'

const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.49'

const args = process.argv.slice(2)
const captureUrl = args[0]
const outDir = args[1] || 'D:/aicode/tmp_zhuqushuju'
// 第三参数：抓包请求里的完整 Cookie 头（PC 微信会话必需，否则报 ret=-3 no session）
const cookie = args[2] || ''

if (!captureUrl || !captureUrl.includes('getmsg')) {
  console.error('用法: node scripts/data/wx-list.mjs "<抓包复制的完整 getmsg URL>" [输出目录]')
  process.exit(1)
}

// 从抓包 URL 取基础参数，翻页时替换 offset
const u = new URL(captureUrl.replace('#', ''))
const params = Object.fromEntries(u.searchParams)
if (!params.key || !params.uin) {
  console.error('抓包 URL 里缺少 key 或 uin 参数，请复制完整的 getmsg 请求 URL')
  process.exit(1)
}

const biz = params.__biz
console.log(`biz: ${biz}, key: ${params.key.slice(0, 8)}...`)

async function fetchPage(offset) {
  const q = new URLSearchParams({ ...params, offset: String(offset), f: 'json', action: 'getmsg' })
  const url = `https://mp.weixin.qq.com/mp/profile_ext?${q}`
  const res = await fetch(url, {
    headers: {
      'User-Agent': UA,
      Referer: 'https://mp.weixin.qq.com/s/index.html?data_version=8550899&fasttmpl_fullversion=8550899-zh_CN-html&fasttmpl_type=0&from_mpxworker=1',
      'X-Requested-With': 'XMLHttpRequest',
      ...(cookie ? { Cookie: cookie } : {}),
    },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (String(data.ret) !== '0') throw new Error(`接口返回 ret=${data.ret}, errmsg=${data.errmsg || ''}（key 可能已失效）`)
  const parsed = JSON.parse(data.general_msg_list || '{}')
  const list = parsed.list || (Array.isArray(parsed) ? parsed : [])
  const items = []
  for (const g of msgs) {
    const dt = g.comm_msg_info?.datetime
    const main = g.app_msg_ext_info
    if (main?.title) {
      items.push({
        title: main.title,
        url: main.content_url?.replace(/&amp;/g, '&'),
        cover: main.cover?.replace(/&amp;/g, '&'),
        digest: main.digest,
        publishTimestamp: dt,
        publishTime: new Date(dt * 1000).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }),
      })
      for (const sub of main.multi_item || []) {
        if (sub.title) {
          items.push({
            title: sub.title,
            url: sub.content_url?.replace(/&amp;/g, '&'),
            cover: sub.cover?.replace(/&amp;/g, '&'),
            digest: sub.digest,
            publishTimestamp: dt,
            publishTime: new Date(dt * 1000).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }),
          })
        }
      }
    }
  }
  return { items, canContinue: data.can_msg_continue === 1, msgCount: msgs.length }
}

fs.mkdirSync(outDir, { recursive: true })
const all = new Map()
let offset = 0
const count = 10
let page = 0

while (true) {
  page++
  try {
    const { items, canContinue } = await fetchPage(offset)
    for (const it of items) if (it.url) all.set(it.url, it)
    console.log(`第 ${page} 页 offset=${offset}: ${items.length} 篇（累计 ${all.size}）`)
    if (!canContinue || items.length === 0) break
    offset += count
    await new Promise((r) => setTimeout(r, 2000)) // 限速防风控
  } catch (e) {
    console.error(`第 ${page} 页失败: ${e.message}`)
    if (all.size === 0) process.exit(1)
    console.warn('保留已拉取的数据继续写盘')
    break
  }
}

const list = [...all.values()].sort((a, b) => (b.publishTimestamp || 0) - (a.publishTimestamp || 0))
fs.writeFileSync(`${outDir}/list.json`, JSON.stringify(list, null, 2), 'utf8')
console.log(`完成：list.json 共 ${list.length} 篇文章`)
