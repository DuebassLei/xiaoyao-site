import type { GlobalConfig } from 'payload'

import { isAdminOrEditor } from '../collections/access'

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: '站点设置',
  admin: { group: '系统' },
  access: {
    read: () => true,
    update: isAdminOrEditor,
  },
  fields: [
    { name: 'siteName', type: 'text', label: '站点名称', defaultValue: '小钥的小站' },
    { name: 'tagline', type: 'text', label: '副标题', defaultValue: 'AI 工具 / 提示词 / 学习笔记' },
    { name: 'description', type: 'textarea', label: '站点描述' },
    { name: 'logo', type: 'upload', relationTo: 'media', label: 'Logo' },
    { name: 'contactEmail', type: 'email', label: '联系邮箱' },
    {
      name: 'githubUrl',
      type: 'text',
      label: 'GitHub 主页',
      admin: {
        description: '填写完整地址，例如 https://github.com/yourname；留空则前台不显示图标。',
      },
      validate: (value: unknown) => {
        if (!value) return true
        if (typeof value !== 'string') return '链接格式不正确'
        try {
          const url = new URL(value)
          return ['http:', 'https:'].includes(url.protocol) || '请填写 http(s) 开头的完整链接'
        } catch {
          return '请填写完整链接，例如 https://github.com/yourname'
        }
      },
    },
    { name: 'icp', type: 'text', label: 'ICP 备案号' },
    { name: 'policeRecord', type: 'text', label: '公安备案号' },
    { name: 'footerText', type: 'text', label: 'Footer 文案' },
  ],
}
