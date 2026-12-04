// 排版引擎包装层：把 dsh-wechat-studio 的公众号排版引擎（vendor/layout + 支撑模块）包装成
// 类型化、同步、浏览器可用的 API。引擎本体是纯 JS 逐字节移植，本文件只做参数收敛、类型与命名导出。
import * as engineModule from './layout.js'
import * as bannerModule from './banner.js'
import { deriveCustomTheme, normalizeHex } from './custom-theme.js'
import { END_MARK_STYLES, normalizeEndMark } from './end-mark.js'
import { IMAGE_FRAME_STYLES, normalizeImageFrame } from './image-frame.js'

export { END_MARK_STYLES, IMAGE_FRAME_STYLES }
export { normalizeEndMark, normalizeImageFrame, normalizeHex, deriveCustomTheme }
export {
  SVG_CARD_KINDS,
  SVG_CARD_KIND_LABELS,
  normalizeSvgCard,
  serializeSvgCard,
  parseSvgCardBlock,
  svgCardDefaultTitle,
  svgCardSourceHash,
} from './svg-cards.js'
export { emphasisFormats, insertFormats, cardMarkdown, formatSelection } from './editor-format.js'

// 引擎为逐字节移植的纯 JS，这里显式声明其真实导出签名
type ThemeTokens = { main: string; soft: string; tint: string; line: string; mark: string }
type EngineModule = {
  THEMES: Record<string, ThemeTokens>
  renderFragment: (source: string, options: Record<string, unknown>) => {
    title: string
    style: string
    theme: string
    html: string
    issues: string[]
    blocking: string[]
  }
  renderSvgCard: (kind: string, title: string, lines: string[], options: Record<string, unknown>) => { html: string; warnings: string[] }
  plainMd: (md: string) => string
}
type BannerModule = {
  build: (spec: Record<string, unknown>, themes?: Record<string, unknown>) => string
  checkSpec: (spec: Record<string, unknown>, svgs: string[]) => string[]
}

const engine = engineModule as unknown as EngineModule
const bannerEngine = bannerModule as unknown as BannerModule

export const STYLES = ['std', 'mag', 'min', 'geek', 'bold', 'neo', 'note', 'zen', 'bento', 'dark'] as const
export type StyleId = (typeof STYLES)[number]

// 与 engine/layout.js 的 STYLES/THEMES 显示名保持一致
export const STYLE_NAMES: Record<StyleId, string> = {
  std: '标准', mag: '杂志', min: '极简', geek: '极客', bold: '醒目', neo: '质感', note: '手账', zen: '雅致', bento: '卡片', dark: '暗夜',
}

export const THEME_NAMES: Record<string, string> = {
  orange: '品牌橙', blue: '科技蓝', teal: '薄荷绿', ink: '墨黑', navy: '藏青金', violet: '葡萄紫', rose: '胭脂红', amber: '琥珀',
  morandi: '莫兰迪', forest: '松柏金', petrol: '孔雀青', mist: '雾霾蓝', matcha: '橄榄绿', cocoa: '可可棕', dusty: '豆沙粉', custom: '自定义',
}

export const THEME_IDS = Object.keys(THEME_NAMES).filter(id => id !== 'custom')

/** 某个配色的五色；自定义时由原色推导。 */
export function themeColors({ theme, color }: { theme?: string; color?: string } = {}) {
  const hex = normalizeHex(color ?? '')
  const themes = engine.THEMES
  const id = theme && theme !== 'custom' && Object.hasOwn(themes, theme) ? theme
    : theme === 'custom' && hex ? 'custom' : 'orange'
  const five = id === 'custom' && hex ? deriveCustomTheme(hex) : themes[id]
  return { main: five.main, soft: five.soft, tint: five.tint, line: five.line, mark: five.mark, name: THEME_NAMES[id] ?? id }
}

export interface BrandOptions {
  author?: string
  slogan?: string
  avatarUrl?: string
}

/** 开头横幅规格：{ slug, title, style: 'poster'|'card', poster|card: {...} }，字段见 banner 引擎。 */
export type BannerSpec = Record<string, unknown>

export interface RenderOptions {
  style?: string
  theme?: string
  /** 自定义配色原色（#RRGGBB），theme 传 'custom' 时生效 */
  color?: string
  banner?: BannerSpec | null
  /** 文末关注卡 */
  followCard?: boolean
  endMark?: string
  imageFrame?: string
  brand?: BrandOptions
  name?: string
}

function themeArgs(theme?: string, color?: string) {
  const customColor = normalizeHex(color ?? '')
  const valid = Boolean(theme) && (Object.hasOwn(engine.THEMES, theme as string) || (theme === 'custom' && customColor))
  return {
    theme: valid ? theme : undefined,
    ...(customColor ? { customColor } : {}),
  }
}

function jsonCopy<T>(value: T): T {
  return value == null ? value : JSON.parse(JSON.stringify(value))
}

export interface FragmentResult {
  html: string
  /** 排版引擎自查发现的问题（含阻断项） */
  issues: string[]
  /** 阻断项：贴到公众号必然出问题的内容（base64 图、飞书临时链接、稿件占位等） */
  blocking: string[]
}

/**
 * 渲染公众号正文 HTML 片段（行内样式，可直接粘贴进公众号编辑器），并附带引擎自查结果。
 */
export function renderFragment(markdown: string, options: RenderOptions = {}): FragmentResult {
  const result = engine.renderFragment(String(markdown ?? ''), {
    outro: options.followCard ? 'true' : 'false',
    endMark: normalizeEndMark(options.endMark ?? 'none', 'none'),
    imageFrame: normalizeImageFrame(options.imageFrame ?? 'default', 'default'),
    brandAuthor: options.brand?.author || undefined,
    brandSlogan: options.brand?.slogan || undefined,
    avatarUrl: options.brand?.avatarUrl || '',
    banner: options.banner ? jsonCopy(options.banner) : undefined,
    style: STYLES.includes(options.style as StyleId) ? options.style : undefined,
    ...themeArgs(options.theme, options.color),
    name: options.name || 'article.md',
  })
  return { html: result.html, issues: result.issues ?? [], blocking: result.blocking ?? [] }
}

export interface SvgCardInput {
  kind: string
  title: string
  lines: string[]
}

/** 单独渲染一张 SVG 动画卡（真实配色），返回可直接复制/插入预览的 HTML。 */
export function renderSvgCardFragment(card: SvgCardInput, options: { style?: string; theme?: string; color?: string } = {}) {
  const customColor = normalizeHex(options.color ?? '')
  const safeTheme = Object.hasOwn(engine.THEMES, options.theme ?? '') || (options.theme === 'custom' && customColor)
    ? (options.theme as string) : 'orange'
  const result = engine.renderSvgCard(card.kind, card.title, card.lines, {
    style: STYLES.includes(options.style as StyleId) ? (options.style as string) : 'std',
    theme: safeTheme,
    ...(customColor ? { customColor } : {}),
  })
  return { html: result.html, warnings: (result.warnings ?? []).join('\n') }
}

/** 横幅规格自检：返回问题列表，空数组表示通过。 */
export function checkBannerSpec(spec: BannerSpec): string[] {
  let out: unknown
  try {
    const copy = jsonCopy(spec)
    out = bannerEngine.checkSpec(copy, [bannerEngine.build(copy)])
  } catch (err) {
    out = [`规格画不出来：${(err as Error)?.name ?? 'Error'}: ${(err as Error)?.message ?? err}`]
  }
  return Array.isArray(out) ? out.map(String) : []
}

/** 读者视角纯文本（用于自检/字数统计），去掉排版标记与固定句。 */
export function plainText(markdown: string, fixedLines: string[] = []): string {
  const body = String(markdown).replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---\n?/, '')
  const plain = engine.plainMd(body)
  const needles = fixedLines.map(line => String(line).trim()).filter(Boolean)
  return plain.split('\n')
    .filter(line => !needles.some(needle => line.includes(needle)))
    .map(line => (/^#{1,6}\s/.test(line) ? line.replace(/^#{1,6}\s+/, '').replace(/\s*\|\s*[A-Za-z0-9 &·'.-]+$/, '') : line.replace(/^>\s?/, '')))
    .join('\n').replace(/\n{3,}/g, '\n\n').trim()
}
