import 'dotenv/config'
import path from 'path'
import { getPayload } from 'payload'
import type { CollectionSlug } from 'payload'

// schema 统一由 src/migrations 管理：空库先跑 npm run migrate，再执行 seed。
// drizzle push 已全局关闭，这里不再强改 NODE_ENV（环境模式不再影响建表）。
// 动态 import 保留，确保 config 在依赖就绪后加载。
const { default: config } = await import('./payload.config')

const payload = await getPayload({ config })

const adminEmail = process.env.ADMIN_EMAIL || 'admin@xiaoyao.local'
const adminPassword = process.env.ADMIN_PASSWORD || 'xiaoyao-admin-2026'

// SQLite 是单写库：web 服务正在运行时跑 seed，写操作偶尔会撞上 SQLITE_BUSY
// （报错顶层是 DrizzleQueryError，真正原因在 cause 里的 "database is locked"）。
// 这里按指数退避重试，避免因为一次锁冲突让整个 seed 中断在半路。
function errorChainMessage(error: unknown): string {
  const parts: string[] = []
  let current: unknown = error
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (current instanceof Error) {
      parts.push(current.message)
      current = (current as Error & { cause?: unknown }).cause
    } else {
      parts.push(String(current))
      break
    }
  }
  return parts.join(' | ')
}

const isDatabaseBusy = (error: unknown) => /SQLITE_BUSY|database is locked/i.test(errorChainMessage(error))

async function withRetry<T>(label: string, run: () => Promise<T>, attempts = 8): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await run()
    } catch (error) {
      if (attempt >= attempts || !isDatabaseBusy(error)) throw error
      const wait = Math.min(1000 * attempt, 5000)
      console.warn(`数据库忙（${label}），${wait}ms 后重试（${attempt}/${attempts - 1}）`)
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
  }
}

async function ensureAdmin() {
  const existing = await withRetry('查询管理员', () =>
    payload.find({
      collection: 'users',
      where: { email: { equals: adminEmail } },
      limit: 1,
      overrideAccess: true,
    }),
  )

  if (existing.docs.length > 0) {
    console.log(`管理员已存在：${adminEmail}`)
    return
  }

  await withRetry('创建管理员', () =>
    payload.create({
      collection: 'users',
      data: {
        email: adminEmail,
        password: adminPassword,
        name: '小钥',
        role: 'admin',
      },
      overrideAccess: true,
    }),
  )
  console.log(`已创建管理员：${adminEmail}`)
}

async function upsertDoc(collection: CollectionSlug, slug: string, data: Record<string, unknown>) {
  const existing = await withRetry(`查询 ${collection}/${slug}`, () =>
    payload.find({
      collection,
      where: { slug: { equals: slug } },
      limit: 1,
      overrideAccess: true,
    }),
  )

  if (existing.docs.length > 0) {
    const doc = await withRetry(`更新 ${collection}/${slug}`, () =>
      payload.update({
        collection,
        id: (existing.docs[0] as { id: number }).id,
        data,
        overrideAccess: true,
      }),
    )
    return doc.id as number
  }

  const doc = await withRetry(`创建 ${collection}/${slug}`, () =>
    payload.create({
      collection,
      // collection 为宽泛的 CollectionSlug 联合类型，data 结构无法静态收窄，运行时按各集合 schema 校验
      data: { ...data, slug } as never,
      overrideAccess: true,
    }),
  )
  return doc.id as number
}

async function main() {
  await ensureAdmin()

  const categorySeed = [
    { slug: 'ai-writing', name: 'AI 写作', emoji: '✍️', description: '写作、润色、摘要与内容整理', sort: 10 },
    { slug: 'ai-image', name: 'AI 绘图', emoji: '🎨', description: '图像生成、设计与视觉灵感', sort: 20 },
    { slug: 'ai-coding', name: 'AI 编程', emoji: '💻', description: '代码补全、调试与开发辅助', sort: 30 },
    { slug: 'ai-office', name: 'AI 办公', emoji: '📊', description: '文档、表格、会议与效率工具', sort: 40 },
    { slug: 'ai-learning', name: 'AI 学习', emoji: '📚', description: '学习、阅读、知识管理与答疑', sort: 50 },
    { slug: 'ai-video', name: 'AI 视频', emoji: '🎬', description: '视频生成、剪辑与数字人', sort: 60 },
    { slug: 'ai-audio', name: 'AI 音频', emoji: '🎧', description: '语音合成、转写与音乐生成', sort: 70 },
    { slug: 'ai-productivity', name: 'AI 效率', emoji: '⚡', description: '搜索、自动化与日常效率', sort: 80 },
  ]

  const categoryIds: Record<string, number> = {}
  for (const item of categorySeed) {
    categoryIds[item.slug] = await upsertDoc('categories', item.slug, item)
  }

  const tagSeed = [
    { slug: 'free', name: '免费' },
    { slug: 'cn', name: '国产' },
    { slug: 'global', name: '海外' },
    { slug: 'open-source', name: '开源' },
    { slug: 'chat', name: '对话' },
    { slug: 'writing', name: '写作' },
    { slug: 'image', name: '图像' },
    { slug: 'video', name: '视频' },
    { slug: 'coding', name: '编程' },
    { slug: 'productivity', name: '效率' },
  ]

  const tagIds: Record<string, number> = {}
  for (const item of tagSeed) {
    tagIds[item.slug] = await upsertDoc('tags', item.slug, item)
  }

  const toolSeed = [
    {
      slug: 'deepseek',
      name: 'DeepSeek',
      tagline: '国产大模型，中文推理和代码能力都很扎实',
      description: '适合日常问答、长文分析、代码解释和推理题。网页端可以直接使用，也有开放平台 API。',
      website: 'https://www.deepseek.com',
      category: categoryIds['ai-writing'],
      tags: [tagIds.cn, tagIds.free, tagIds.chat],
      pricing: 'free',
      platforms: ['web', 'api'],
      region: 'cn',
      featured: true,
      sort: 1,
    },
    {
      slug: 'doubao',
      name: '豆包',
      tagline: '字节跳动的 AI 助手，日常问答和写作都顺手',
      description: '覆盖对话、写作、翻译、图片理解等常见场景，适合作为日常使用的入门 AI 助手。',
      website: 'https://www.doubao.com',
      category: categoryIds['ai-writing'],
      tags: [tagIds.cn, tagIds.free, tagIds.chat],
      pricing: 'free',
      platforms: ['web', 'ios', 'android'],
      region: 'cn',
      featured: true,
      sort: 2,
    },
    {
      slug: 'kimi',
      name: 'Kimi',
      tagline: '长文本阅读和资料整理的好帮手',
      description: '擅长处理长文档、网页和 PDF，适合读报告、整理资料、做读书笔记。',
      website: 'https://kimi.moonshot.cn',
      category: categoryIds['ai-learning'],
      tags: [tagIds.cn, tagIds.free, tagIds.chat],
      pricing: 'free',
      platforms: ['web', 'ios', 'android'],
      region: 'cn',
      featured: true,
      sort: 3,
    },
    {
      slug: 'qwen',
      name: '通义千问',
      tagline: '阿里的大模型助手，办公和学习场景覆盖广',
      description: '支持对话、写作、文档处理和多模态理解，适合办公与学习日常使用。',
      website: 'https://tongyi.aliyun.com/qianwen',
      category: categoryIds['ai-office'],
      tags: [tagIds.cn, tagIds.free, tagIds.chat],
      pricing: 'free',
      platforms: ['web', 'ios', 'android'],
      region: 'cn',
      featured: false,
      sort: 4,
    },
    {
      slug: 'chatgpt',
      name: 'ChatGPT',
      tagline: 'OpenAI 的通用对话助手，生态和插件丰富',
      description: '适合写作、学习、代码和日常问答。免费版可用，进阶功能需要订阅。',
      website: 'https://chatgpt.com',
      category: categoryIds['ai-writing'],
      tags: [tagIds.global, tagIds.chat],
      pricing: 'freemium',
      platforms: ['web', 'ios', 'android'],
      region: 'global',
      featured: true,
      sort: 5,
    },
    {
      slug: 'claude',
      name: 'Claude',
      tagline: '长文写作和代码理解体验很舒服的助手',
      description: '适合长文写作、文档分析、代码阅读和结构化思考。界面简洁，输出稳定。',
      website: 'https://claude.ai',
      category: categoryIds['ai-writing'],
      tags: [tagIds.global, tagIds.chat, tagIds.writing],
      pricing: 'freemium',
      platforms: ['web', 'desktop'],
      region: 'global',
      featured: true,
      sort: 6,
    },
    {
      slug: 'gemini',
      name: 'Gemini',
      tagline: 'Google 的多模态助手，图片和文档理解不错',
      description: '支持文本、图片、文档等多模态输入，适合资料分析和跨语言阅读。',
      website: 'https://gemini.google.com',
      category: categoryIds['ai-learning'],
      tags: [tagIds.global, tagIds.chat],
      pricing: 'freemium',
      platforms: ['web', 'ios', 'android'],
      region: 'global',
      featured: false,
      sort: 7,
    },
  ]

  const moreTools = [
    {
      slug: 'cursor',
      name: 'Cursor',
      tagline: '面向开发者的 AI 代码编辑器',
      description: '在编辑器里直接对话、补全和重构代码，适合已经有编程基础的人提升效率。',
      website: 'https://cursor.com',
      category: categoryIds['ai-coding'],
      tags: [tagIds.global, tagIds.coding],
      pricing: 'freemium',
      platforms: ['desktop'],
      region: 'global',
      featured: true,
      sort: 8,
    },
    {
      slug: 'github-copilot',
      name: 'GitHub Copilot',
      tagline: 'GitHub 官方的代码补全助手',
      description: '和主流编辑器集成，适合日常写代码时做补全、解释和简单重构。',
      website: 'https://github.com/features/copilot',
      category: categoryIds['ai-coding'],
      tags: [tagIds.global, tagIds.coding],
      pricing: 'paid',
      platforms: ['desktop', 'extension'],
      region: 'global',
      featured: false,
      sort: 9,
    },
    {
      slug: 'midjourney',
      name: 'Midjourney',
      tagline: '风格化图像生成工具，审美表现突出',
      description: '适合概念图、插画和视觉探索。需要订阅，适合对画面风格有要求的人。',
      website: 'https://www.midjourney.com',
      category: categoryIds['ai-image'],
      tags: [tagIds.global, tagIds.image],
      pricing: 'paid',
      platforms: ['web'],
      region: 'global',
      featured: true,
      sort: 10,
    },
    {
      slug: 'jimeng',
      name: '即梦',
      tagline: '国产图像与视频生成工具，上手门槛低',
      description: '支持文生图、图生图和短视频生成，适合做封面、插画和创意草稿。',
      website: 'https://jimeng.jianying.com',
      category: categoryIds['ai-image'],
      tags: [tagIds.cn, tagIds.image, tagIds.video],
      pricing: 'freemium',
      platforms: ['web', 'ios', 'android'],
      region: 'cn',
      featured: true,
      sort: 11,
    },
    {
      slug: 'kling',
      name: '可灵',
      tagline: '国产视频生成模型，画面运动表现不错',
      description: '适合把文字或图片变成短视频，可用于创意短片、分镜预演和内容草稿。',
      website: 'https://klingai.kuaishou.com',
      category: categoryIds['ai-video'],
      tags: [tagIds.cn, tagIds.video],
      pricing: 'freemium',
      platforms: ['web'],
      region: 'cn',
      featured: false,
      sort: 12,
    },
    {
      slug: 'metaso',
      name: '秘塔 AI 搜索',
      tagline: '带引用来源的 AI 搜索与资料整理',
      description: '适合查资料、读报告和做研究型搜索，答案会附带来源链接，方便核对。',
      website: 'https://metaso.cn',
      category: categoryIds['ai-productivity'],
      tags: [tagIds.cn, tagIds.free],
      pricing: 'free',
      platforms: ['web'],
      region: 'cn',
      featured: true,
      sort: 13,
    },
    {
      slug: 'tingwu',
      name: '通义听悟',
      tagline: '会议、课程和访谈的语音转写助手',
      description: '支持录音转文字、发言人区分和要点总结，适合整理会议纪要和学习笔记。',
      website: 'https://tingwu.aliyun.com',
      category: categoryIds['ai-audio'],
      tags: [tagIds.cn, tagIds.productivity],
      pricing: 'freemium',
      platforms: ['web'],
      region: 'cn',
      featured: false,
      sort: 14,
    },
    {
      slug: 'notion-ai',
      name: 'Notion AI',
      tagline: '在笔记和文档里直接调用 AI',
      description: '适合在已有的 Notion 工作区里做总结、改写、翻译和头脑风暴。',
      website: 'https://www.notion.so/product/ai',
      category: categoryIds['ai-office'],
      tags: [tagIds.global, tagIds.writing, tagIds.productivity],
      pricing: 'paid',
      platforms: ['web', 'desktop', 'ios', 'android'],
      region: 'global',
      featured: false,
      sort: 15,
    },
  ]

  const allTools = [...toolSeed, ...moreTools]
  for (const item of allTools) {
    await upsertDoc('tools', item.slug, {
      ...item,
      status: 'published',
      publishedAt: new Date().toISOString(),
    })
  }
  console.log(`已写入 ${allTools.length} 个工具`)

  const resourceRootSeed = [
    { slug: 'film', name: '影视', icon: '🎬', description: '电影、剧集相关的资料与正版观看平台', sort: 10 },
    { slug: 'music', name: '音乐', icon: '🎵', description: '在线听歌、找歌与音乐学习', sort: 20 },
    { slug: 'skills', name: '技能', icon: '🛠️', description: '编程、设计等实用技能学习资源', sort: 30 },
    { slug: 'resource-tools', name: '工具', icon: '🧰', description: '日常高频使用的在线工具', sort: 40 },
    { slug: 'learning', name: '学习', icon: '📚', description: '课程、文档与知识库', sort: 50 },
  ]

  const resourceCategoryIds: Record<string, number> = {}
  for (const item of resourceRootSeed) {
    resourceCategoryIds[item.slug] = await upsertDoc('resource-categories', item.slug, item)
  }

  const resourceChildSeed = [
    { slug: 'film-review', name: '影评与资料', icon: '⭐', parent: resourceCategoryIds.film, sort: 10 },
    { slug: 'film-watch', name: '正版观看', icon: '▶️', parent: resourceCategoryIds.film, sort: 20 },
    { slug: 'music-listen', name: '在线听歌', icon: '🎧', parent: resourceCategoryIds.music, sort: 10 },
    { slug: 'music-learn', name: '音乐学习', icon: '🎼', parent: resourceCategoryIds.music, sort: 20 },
    { slug: 'skill-coding', name: '编程开发', icon: '💻', parent: resourceCategoryIds.skills, sort: 10 },
    { slug: 'skill-design', name: '设计素材', icon: '🎨', parent: resourceCategoryIds.skills, sort: 20 },
    { slug: 'tool-image', name: '图片处理', icon: '🖼️', parent: resourceCategoryIds['resource-tools'], sort: 10 },
    { slug: 'tool-online', name: '在线工具', icon: '⚙️', parent: resourceCategoryIds['resource-tools'], sort: 20 },
    { slug: 'learn-doc', name: '文档教程', icon: '📄', parent: resourceCategoryIds.learning, sort: 10 },
    { slug: 'learn-course', name: '视频课程', icon: '🎓', parent: resourceCategoryIds.learning, sort: 20 },
  ]

  for (const item of resourceChildSeed) {
    resourceCategoryIds[item.slug] = await upsertDoc('resource-categories', item.slug, item)
  }
  console.log(`已写入 ${resourceRootSeed.length + resourceChildSeed.length} 个资源分类`)

  const resourceSeed = [
    {
      slug: 'douban-movie',
      title: '豆瓣电影',
      url: 'https://movie.douban.com',
      description: '查电影评分、影评、剧照和演职员信息，找片前先看一眼评价。',
      category: resourceCategoryIds['film-review'],
      featured: true,
      sort: 1,
    },
    {
      slug: 'imdb',
      title: 'IMDb',
      url: 'https://www.imdb.com',
      description: '全球影视资料库，查演员、剧集、评分和上映信息。',
      category: resourceCategoryIds['film-review'],
      sort: 2,
    },
    {
      slug: 'bilibili-movie',
      title: '哔哩哔哩',
      url: 'https://www.bilibili.com',
      description: '正版电影、纪录片、番剧和影视解说内容。',
      category: resourceCategoryIds['film-watch'],
      sort: 3,
    },
    {
      slug: 'tencent-video',
      title: '腾讯视频',
      url: 'https://v.qq.com',
      description: '正版影视剧、综艺和动漫在线观看。',
      category: resourceCategoryIds['film-watch'],
      sort: 4,
    },
    {
      slug: 'netease-music',
      title: '网易云音乐',
      url: 'https://music.163.com',
      description: '在线听歌、歌单推荐、歌词和乐评社区。',
      category: resourceCategoryIds['music-listen'],
      featured: true,
      sort: 1,
    },
    {
      slug: 'qq-music',
      title: 'QQ 音乐',
      url: 'https://y.qq.com',
      description: '正版曲库，在线听歌和数字专辑。',
      category: resourceCategoryIds['music-listen'],
      sort: 2,
    },
    {
      slug: 'musicca',
      title: 'Musicca',
      url: 'https://www.musicca.com',
      description: '免费乐理练习、音阶与和弦工具，适合音乐入门。',
      category: resourceCategoryIds['music-learn'],
      sort: 3,
    },
    {
      slug: 'musescore',
      title: 'MuseScore',
      url: 'https://musescore.com',
      description: '乐谱分享与制谱社区，可以找谱、试听和下载。',
      category: resourceCategoryIds['music-learn'],
      sort: 4,
    },
    {
      slug: 'mdn',
      title: 'MDN Web Docs',
      url: 'https://developer.mozilla.org',
      description: '前端与 Web 技术的权威文档，查 API 和语法都靠它。',
      category: resourceCategoryIds['skill-coding'],
      featured: true,
      sort: 1,
    },
    {
      slug: 'runoob',
      title: '菜鸟教程',
      url: 'https://www.runoob.com',
      description: '中文编程入门教程，覆盖常见语言和基础语法。',
      category: resourceCategoryIds['skill-coding'],
      sort: 2,
    },
    {
      slug: 'freecodecamp',
      title: 'freeCodeCamp',
      url: 'https://www.freecodecamp.org',
      description: '免费编程课程与练习项目，适合边做边学。',
      category: resourceCategoryIds['skill-coding'],
      sort: 3,
    },
    {
      slug: 'photopea',
      title: 'Photopea',
      url: 'https://www.photopea.com',
      description: '浏览器里的在线 PS，打开 PSD 也不用装软件。',
      category: resourceCategoryIds['skill-design'],
      featured: true,
      sort: 1,
    },
    {
      slug: 'unsplash',
      title: 'Unsplash',
      url: 'https://unsplash.com',
      description: '免费可商用的高清图片素材，适合做封面和配图。',
      category: resourceCategoryIds['skill-design'],
      sort: 2,
    },
    {
      slug: 'tinypng',
      title: 'TinyPNG',
      url: 'https://tinypng.com',
      description: '在线压缩 PNG / JPG / WebP 图片，几乎不损画质。',
      category: resourceCategoryIds['tool-image'],
      featured: true,
      sort: 1,
    },
    {
      slug: 'removebg',
      title: 'remove.bg',
      url: 'https://www.remove.bg',
      description: '一键去除图片背景，做头像和商品图很省事。',
      category: resourceCategoryIds['tool-image'],
      sort: 2,
    },
    {
      slug: 'notion',
      title: 'Notion',
      url: 'https://www.notion.so',
      description: '笔记、文档、数据库和知识库，一站式整理信息。',
      category: resourceCategoryIds['tool-online'],
      sort: 3,
    },
    {
      slug: 'canva',
      title: 'Canva 可画',
      url: 'https://www.canva.com',
      description: '在线做海报、封面和演示文稿，模板丰富。',
      category: resourceCategoryIds['tool-online'],
      sort: 4,
    },
    {
      slug: 'wikipedia',
      title: '维基百科',
      url: 'https://zh.wikipedia.org',
      description: '开放的在线百科全书，查概念和背景资料很方便。',
      category: resourceCategoryIds['learn-doc'],
      sort: 1,
    },
    {
      slug: 'zhihu',
      title: '知乎',
      url: 'https://www.zhihu.com',
      description: '中文问答与经验分享社区，适合查经验类问题。',
      category: resourceCategoryIds['learn-doc'],
      sort: 2,
    },
    {
      slug: 'icourse163',
      title: '中国大学 MOOC',
      url: 'https://www.icourse163.org',
      description: '国内高校课程的在线学习平台，很多课程免费。',
      category: resourceCategoryIds['learn-course'],
      sort: 1,
    },
    {
      slug: 'coursera',
      title: 'Coursera',
      url: 'https://www.coursera.org',
      description: '海外高校与企业的在线课程，部分课程可免费旁听。',
      category: resourceCategoryIds['learn-course'],
      sort: 2,
    },
  ]

  for (const item of resourceSeed) {
    await upsertDoc('resources', item.slug, {
      ...item,
      status: 'published',
      publishedAt: new Date().toISOString(),
    })
  }
  console.log(`已写入 ${resourceSeed.length} 条资源`)

  const articleSeed = [
    {
      slug: 'how-i-choose-ai-tools',
      title: '我的 AI 工具筛选原则：先看它是否真的省时间',
      type: 'note',
      excerpt: '工具越多，越容易把时间花在切换上。我给自己定了三条筛选原则。',
      content: `## 先问自己：它替代了哪个动作

我选工具时不再看功能列表有多长，而是看它能不能替代一个我每天都会做的动作。

## 三条原则

1. **能少一步就少一步**：如果它只是把原来的流程换了个界面，我不会长期用。
2. **输出能直接进入下一步**：摘要能直接变成笔记，代码能直接跑起来，才算真正省时间。
3. **三个月后还在用**：新工具先试用一周，能留下来再写进自己的工具箱。

## 最后

工具不是越多越好。把常用的三五个用熟，比收藏一百个更有价值。`,
      tags: [tagIds.productivity, tagIds.chat],
      featured: true,
    },
    {
      slug: 'four-steps-to-clear-prompts',
      title: '提示词写清楚的四步法',
      type: 'tutorial',
      excerpt: '把模糊的想法写成模型能执行的任务，通常只需要四步。',
      content: `## 第一步：说清楚目标

不要只说“帮我写一下”，而是说明你要什么结果、给谁看、用来做什么。

## 第二步：给背景

把必要的资料、限制和上下文放进去。模型不会读心，背景越清楚，结果越稳定。

## 第三步：给例子

给一个你满意的样例，比十句形容词更有用。

## 第四步：约定输出格式

告诉它用表格、列表、Markdown 还是固定字段。格式清楚，后续整理成本更低。`,
      tags: [tagIds.writing, tagIds.productivity],
      featured: true,
    },
    {
      slug: 'ai-note-workflow',
      title: '用 AI 整理学习笔记的工作流',
      type: 'note',
      excerpt: '从收集、提炼到归档，我固定用三步处理每天读到的内容。',
      content: `## 收集

看到值得留下的内容，先丢进一个临时收件箱，不在当下整理。

## 提炼

每天固定十分钟，让 AI 把原文压缩成三个问题：讲了什么、为什么重要、我能怎么用。

## 归档

按主题打标签，写一句自己的话。没有自己的话，这条笔记就不算完成。`,
      tags: [tagIds.productivity, tagIds.writing],
      featured: false,
    },
    {
      slug: 'first-ai-coding-tool',
      title: '新手怎么选第一个 AI 编程工具',
      type: 'guide',
      excerpt: '不要一上来就买最贵的，先看你的学习阶段和项目类型。',
      content: `## 完全零基础

先用对话式助手解释报错和概念，不要急着上编辑器插件。

## 已经能写小项目

可以试试带 AI 的编辑器，重点是让它解释代码，而不是替你写完。

## 已经有工作流

再考虑订阅式代码助手，把它放进你现有的编辑器和代码审查流程里。`,
      tags: [tagIds.coding, tagIds.chat],
      featured: false,
    },
    {
      slug: 'weekly-report-template',
      title: '我用 AI 做周报的固定模板',
      type: 'tutorial',
      excerpt: '把一周的零散记录丢给模型，按固定结构整理成周报。',
      content: `## 输入

我每周会记录三类内容：完成了什么、遇到了什么问题、下周准备做什么。

## 提示词结构

请把下面的记录整理成周报，分为“本周完成”“问题与风险”“下周计划”三部分，语言简洁，不要编造没有的信息。

## 输出

最后自己再校对一遍，确认数字和项目名称没有错。`,
      tags: [tagIds.productivity, tagIds.writing],
      featured: true,
    },
    {
      slug: 'stop-chasing-perfect-prompts',
      title: '为什么我不再追求万能提示词',
      type: 'note',
      excerpt: '提示词不是魔法咒语，稳定的流程比华丽的句子更重要。',
      content: `## 万能提示词的问题

网上很多“万能提示词”看起来很长，但换一个任务就不适用了。

## 更有效的做法

把任务拆小，给清楚的背景和样例，再用固定格式输出。必要时多跑几轮，而不是把所有要求塞进一段话。

## 结论

提示词是沟通工具，不是收藏品。能解决你手头问题的，就是好提示词。`,
      tags: [tagIds.writing, tagIds.productivity],
      featured: false,
    },
  ]

  for (const item of articleSeed) {
    await upsertDoc('articles', item.slug, {
      ...item,
      status: 'published',
      publishedAt: new Date().toISOString(),
    })
  }
  console.log(`已写入 ${articleSeed.length} 篇文章`)

  const promptSeed = [
    {
      slug: 'article-summary',
      title: '长文摘要提炼',
      description: '把长文章压缩成结构化要点，保留关键信息。',
      prompt: `请阅读下面的文章，并输出：
1. 一句话总结
2. 五个关键要点
3. 文中提到的行动建议

不要编造原文没有的信息。

文章内容：
{{在这里粘贴文章}}`,
      model: ['general', 'chatgpt', 'claude', 'deepseek'],
      tags: [tagIds.writing, tagIds.productivity],
    },
    {
      slug: 'meeting-notes',
      title: '会议纪要整理',
      description: '把零散会议记录整理成可执行的纪要。',
      prompt: `请把下面的会议记录整理成会议纪要，包含：
- 会议主题
- 关键结论
- 待办事项（负责人 + 截止时间）
- 需要进一步确认的问题

会议记录：
{{在这里粘贴记录}}`,
      model: ['general', 'chatgpt', 'claude', 'deepseek'],
      tags: [tagIds.productivity, tagIds.writing],
    },
    {
      slug: 'code-error-explainer',
      title: '代码报错解释',
      description: '让模型用新手能懂的方式解释报错并给出修复方向。',
      prompt: `你是一位耐心的编程老师。请解释下面的报错：
1. 这个报错是什么意思
2. 最可能的原因
3. 如何排查
4. 修复后的代码示例

代码和报错：
{{在这里粘贴代码和报错}}`,
      model: ['general', 'chatgpt', 'claude', 'deepseek'],
      tags: [tagIds.coding],
    },
    {
      slug: 'english-polish',
      title: '英文表达润色',
      description: '保留原意的前提下，让英文表达更自然。',
      prompt: `Please polish the following English text. Keep the original meaning, make it natural and concise, and explain the three most important changes.

Text:
{{在这里粘贴英文}}`,
      model: ['general', 'chatgpt', 'claude', 'gemini'],
      tags: [tagIds.writing],
    },
    {
      slug: 'video-script-outline',
      title: '短视频脚本大纲',
      description: '把一个主题拆成有开头、过程和结尾的短视频脚本。',
      prompt: `请围绕“{{主题}}”写一个 60 秒短视频脚本大纲，包含：
- 3 秒钩子
- 30 秒主体（分 3 个点）
- 结尾行动建议
- 画面提示

语言口语化，不要夸张承诺。`,
      model: ['general', 'chatgpt', 'deepseek'],
      tags: [tagIds.video, tagIds.writing],
    },
    {
      slug: 'image-style-description',
      title: '画面风格描述',
      description: '把脑海里的画面拆成可用的图像提示词。',
      prompt: `请把下面的画面想法改写成一段图像生成提示词，包含：主体、环境、光线、构图、色调、风格。不要包含真实人物姓名或受版权保护的角色。

画面想法：
{{在这里描述画面}}`,
      model: ['general', 'midjourney'],
      tags: [tagIds.image],
    },
  ]

  for (const item of promptSeed) {
    await upsertDoc('prompts', item.slug, {
      ...item,
      status: 'published',
      publishedAt: new Date().toISOString(),
    })
  }
  console.log(`已写入 ${promptSeed.length} 个提示词`)

  const workSeed = [
    {
      slug: 'xiaoyao-site',
      name: '小钥的小站',
      tagline: '你现在看到的这个站点：AI 工具、提示词和学习笔记的个人内容站。',
      url: 'https://xiaoyueai.site',
      kind: 'website',
      tech: ['Next.js', 'Payload CMS', 'Tailwind CSS', 'SQLite'],
      year: '2026',
      description: `## 做了什么

一个自用的个人内容站，把 AI 工具库、可复制的提示词和日常学习笔记放在同一个地方。

## 技术选择

- **Next.js App Router**：页面服务端渲染，内容更新后立刻生效
- **Payload CMS**：工具、提示词、文章和作品都在同一个后台维护
- **SQLite + 本地图床**：单机部署，备份就是打包一个目录

## 一点心得

先把内容模型定清楚，再写页面，比边写页面边改字段省事得多。`,
      featured: true,
      sort: 1,
    },
  ]

  for (const item of workSeed) {
    await upsertDoc('works', item.slug, {
      ...item,
      status: 'published',
      publishedAt: new Date().toISOString(),
    })
  }
  console.log(`已写入 ${workSeed.length} 个作品`)

  const pageSeed = [
    {
      slug: 'about',
      title: '关于本站',
      content: `## 小钥的小站

这是一个个人学习和分享的小站，主要记录 AI 工具、提示词和日常学习笔记。

本站为非商业个人站点，不提供账号注册、评论、投稿或任何付费服务。

## 联系方式

如果发现内容有误或涉及版权问题，欢迎通过邮箱联系。`,
      status: 'published',
    },
    {
      slug: 'privacy',
      title: '隐私政策',
      content: `## 我们收集什么

本站不提供账号注册和登录，不主动收集姓名、手机号、身份证号等个人信息。

## 统计

本站可能使用自托管统计工具记录页面访问量，用于了解内容受欢迎程度。统计过程不建立个人画像，也不用于广告投放。

## 外部链接

本站包含指向第三方网站的链接，第三方的隐私政策由其自行负责。

## 联系

如对本隐私政策有疑问，可通过关于页留下的邮箱联系。`,
      status: 'published',
    },
    {
      slug: 'disclaimer',
      title: '免责声明',
      content: `## 内容说明

本站内容为个人学习记录和工具介绍，仅供参考，不构成任何专业建议。

## 外部链接

本站会链接到第三方工具官网。第三方服务的内容、价格、可用性和安全性由该服务提供方负责，本站不提供账号代充、共享、破解或任何绕过访问限制的服务。

## 版权

如本站内容侵犯了你的权益，请联系我们，我们会尽快处理。

## AI 内容

本站部分配图或示例可能由 AI 生成，已在相应位置标注。`,
      status: 'published',
    },
  ]

  for (const item of pageSeed) {
    await upsertDoc('pages', item.slug, item)
  }
  console.log(`已写入 ${pageSeed.length} 个单页`)

  const logoExisting = await withRetry('查询 logo', () =>
    payload.find({
      collection: 'media',
      where: { alt: { equals: '小钥的小站 Logo' } },
      limit: 1,
      overrideAccess: true,
    }),
  )

  let logoId = (logoExisting.docs[0] as { id: number } | undefined)?.id
  if (!logoId) {
    const logo = await withRetry('上传 logo', () =>
      payload.create({
        collection: 'media',
        data: { alt: '小钥的小站 Logo' },
        filePath: path.resolve(process.cwd(), 'public/logo.png'),
        overrideAccess: true,
      }),
    )
    logoId = logo.id as number
  }

  await withRetry('写入站点设置', () =>
    payload.updateGlobal({
      slug: 'site-settings',
      data: {
        siteName: '小钥的小站',
        tagline: 'AI 工具 / 提示词 / 学习笔记',
        description: '一个个人学习和分享的小站，记录 AI 工具、提示词和日常学习笔记。',
        logo: logoId,
        contactEmail: 'hello@xiaoyao.site',
        githubUrl: 'https://github.com/DuebassLei',
        icp: '',
        policeRecord: '',
        footerText: '个人学习与分享，非商业站点',
        worksTitle: '作品集',
        worksIntro: '这里放我自己做的东西：网站、小程序、开源小项目，以及一些视觉上的尝试。每个作品都能点进去看实际效果。',
      },
      overrideAccess: true,
    }),
  )

  console.log('站点设置已更新')
  console.log('Seed 完成')
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
