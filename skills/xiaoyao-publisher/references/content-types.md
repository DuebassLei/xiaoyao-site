# 内容类型与字段规范

通用规则：

- 文件为 Markdown + YAML front matter，第一行是 `---`，front matter 用第二个 `---` 结束，之后是正文。
- `kind` 决定内容类型；slug 只允许小写英文字母、数字和连字符。
- 正文按各类型的「正文映射」使用；资源导航无正文，写了会报错。
- 未知字段会被校验器拒绝（防止拼写错误导致内容静默丢失）。
- 文件里的状态不触发发布：状态由 CLI 命令和服务端决定，文件里不写 status。

## 文章 article → articles 集合

| 字段 | 必填 | 说明 |
|---|---|---|
| title | ✅ | 标题 |
| slug | ✅ | URL 标识 |
| type |  | note（学习笔记）/ tutorial（教程）/ guide（工具心得） |
| excerpt |  | 摘要，最多 300 字符 |
| tags |  | 标签 slug 数组 |
| externalUrl |  | 公众号等原文链接，http(s) |
| seoTitle / seoDescription |  | SEO 描述最多 200 字符 |

正文映射：`content`（Markdown）。正文与 externalUrl 至少一个。

## AI 工具 tool → tools 集合

| 字段 | 必填 | 说明 |
|---|---|---|
| name | ✅ | 工具名称 |
| slug | ✅ | URL 标识 |
| tagline | ✅ | 一句话介绍 |
| website | ✅ | 官网链接，http(s) |
| category | ✅ | 工具分类 slug（categories 集合，`metadata` 命令可查） |
| pricing |  | free / freemium / paid / open-source |
| platforms |  | web / ios / android / desktop / api / extension（数组） |
| region |  | cn / global |
| tags |  | 标签 slug 数组 |
| seoTitle / seoDescription |  |  |

正文映射：`description`（Markdown，工具详细介绍）。

注意：工具分类属于 `categories`，资源分类属于 `resource-categories`，二者不能混用。

## 资源导航 resource → resources 集合

| 字段 | 必填 | 说明 |
|---|---|---|
| title | ✅ | 资源名称 |
| slug | ✅ | URL 标识 |
| url | ✅ | 资源链接，http(s) |
| category | ✅ | 资源分类 slug（resource-categories 集合，有父子层级） |
| description |  | 一句话简介，最多 300 字符 |
| seoTitle / seoDescription |  |  |

正文映射：无。front matter 之后不能有正文。

## 提示词 prompt → prompts 集合

| 字段 | 必填 | 说明 |
|---|---|---|
| title | ✅ | 标题 |
| slug | ✅ | URL 标识 |
| description |  | 简介，最多 300 字符 |
| model |  | general / chatgpt / claude / gemini / deepseek / midjourney / video（数组） |
| tags |  | 标签 slug 数组 |
| seoTitle / seoDescription |  |  |

正文映射：`prompt`（提示词正文，保留换行，最多 100,000 字符）。

## 作品 work → works 集合

| 字段 | 必填 | 说明 |
|---|---|---|
| name | ✅ | 作品名称 |
| slug | ✅ | URL 标识 |
| url | ✅ | 作品访问地址，http(s) |
| workKind |  | website / miniprogram / open-source / design / other（映射到 works.kind） |
| tagline |  | 一句话介绍 |
| tech |  | 技术栈/关键词数组 |
| year |  | 完成年份，如 2026 |
| seoTitle / seoDescription |  |  |

正文映射：`description`（Markdown，项目介绍）。

注意：文件级 `kind: work` 是内容类型；`workKind` 才是作品类型枚举，两者不同。
