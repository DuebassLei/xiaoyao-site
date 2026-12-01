export function formatDate(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

export const pricingLabels: Record<string, string> = {
  free: '免费',
  freemium: '免费增值',
  paid: '付费',
  'open-source': '开源',
}

export const regionLabels: Record<string, string> = {
  cn: '国产',
  global: '海外',
}

export const articleTypeLabels: Record<string, string> = {
  note: '学习笔记',
  tutorial: '教程',
  guide: '工具心得',
}

export const platformLabels: Record<string, string> = {
  web: '网页',
  ios: 'iOS',
  android: 'Android',
  desktop: '桌面端',
  api: 'API',
  extension: '浏览器插件',
}

export const modelLabels: Record<string, string> = {
  general: '通用',
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  deepseek: 'DeepSeek',
  midjourney: 'Midjourney',
  video: '即梦 / 可灵',
}
