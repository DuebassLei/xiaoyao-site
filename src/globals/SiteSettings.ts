import type { GlobalConfig } from 'payload'

import { isAdminOrEditor } from '../collections/access'

/**
 * 站点设置：前台展示用的基础信息。
 * 字段按用途分到 5 个 Tab，tab 是纯展示层，不改变字段路径与数据库结构。
 */
export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: '站点设置',
  admin: {
    group: '系统',
    description: '这里的信息会直接展示在前台页头、页脚和首页，修改后自动刷新站点缓存。',
  },
  access: {
    read: () => true,
    update: isAdminOrEditor,
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: '基础信息',
          fields: [
            {
              name: 'siteName',
              type: 'text',
              label: '站点名称',
              defaultValue: '小钥的小站',
              admin: { description: '显示在页头、页脚和浏览器标签上。' },
            },
            {
              name: 'tagline',
              type: 'text',
              label: '副标题',
              defaultValue: 'AI 工具 / 提示词 / 学习笔记',
              admin: { description: '显示在首页大标题下方。' },
            },
            {
              name: 'description',
              type: 'textarea',
              label: '站点描述',
              admin: { description: '用于 SEO 描述和分享卡片，建议 80 字以内。' },
            },
            {
              name: 'logo',
              type: 'upload',
              relationTo: 'media',
              label: 'Logo',
              admin: { description: '建议使用透明背景的正方形 PNG，显示尺寸约 40×40。' },
            },
          ],
        },
        {
          label: '联系方式',
          fields: [
            {
              name: 'contactEmail',
              type: 'email',
              label: '联系邮箱',
              admin: { description: '显示在页脚，留空则不显示。' },
            },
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
          ],
        },
        {
          label: '备案与页脚',
          admin: { description: 'ICP 备案号与公安备案号属于合规信息，请与备案系统保持一致。' },
          fields: [
            {
              name: 'icp',
              type: 'text',
              label: 'ICP 备案号',
              admin: { description: '例如：京ICP备2024000000号-1；留空则前台不显示。' },
            },
            {
              name: 'policeRecord',
              type: 'text',
              label: '公安备案号',
              admin: { description: '例如：京公网安备 11010502000000 号；留空则前台不显示。' },
            },
            {
              name: 'footerText',
              type: 'text',
              label: 'Footer 文案',
              admin: { description: '页脚版权或说明文案，例如 © 2026 小钥的小站。留空则显示默认文案。' },
            },
          ],
        },
        {
          label: '首页轮播',
          fields: [
            {
              name: 'banners',
              type: 'array',
              label: '轮播图',
              maxRows: 3,
              admin: {
                description:
                  '显示在首页右侧的横向轮播图，建议上传 1200×420 左右的横向图片（约 21:9）。未配置时前台显示默认的三张推广卡片。',
              },
              fields: [
                { name: 'image', type: 'upload', relationTo: 'media', label: '图片', required: true },
                {
                  name: 'title',
                  type: 'text',
                  label: '图片说明',
                  admin: { description: '无障碍描述，留空则使用图片自带说明。' },
                },
                {
                  name: 'link',
                  type: 'text',
                  label: '跳转链接',
                  admin: {
                    description: '点击轮播图跳转的地址，例如 /tools 或完整网址；留空则不可点击。',
                  },
                },
              ],
            },
          ],
        },
        {
          label: '作品集页',
          fields: [
            {
              name: 'worksTitle',
              type: 'text',
              label: '作品集标题',
              admin: { description: '留空则显示「作品集」。' },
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
    },
  ],
}
