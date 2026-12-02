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
    {
      name: 'qrImage',
      type: 'upload',
      relationTo: 'media',
      label: '二维码图片',
      admin: {
        description: '上传微信、公众号或联系方式二维码；留空则底部不显示。建议使用清晰的正方形图片。',
      },
    },
    {
      name: 'qrName',
      type: 'text',
      label: '二维码名称',
      admin: {
        description: '显示在二维码上方，例如「微信公众号」「微信联系我」；留空则显示「二维码」。',
      },
    },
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
    {
      type: 'collapsible',
      label: '作品集页面',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'worksTitle',
          type: 'text',
          label: '作品集标题',
          admin: { description: '留空则显示「作品集」' },
        },
        {
          name: 'worksIntro',
          type: 'textarea',
          label: '作品集简介',
          admin: { description: '显示在作品集页标题下方，介绍你做什么类型的作品。' },
        },
      ],
    },
  ],
}
