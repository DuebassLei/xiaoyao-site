import type { CollectionConfig } from 'payload'

import { isAdminOrEditor, publishedOrAdmin } from './access'
import { featuredField, publishedAtField, seoFields, slugField, statusField } from './fields'

export const Articles: CollectionConfig = {
  slug: 'articles',
  labels: { singular: '文章笔记', plural: '文章笔记' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'type', 'featured', 'status', 'publishedAt'],
    group: '内容',
    description: '站内的学习笔记、教程与工具心得，发布后展示在 /articles。',
  },
  access: {
    read: publishedOrAdmin,
    create: isAdminOrEditor,
    update: isAdminOrEditor,
    delete: isAdminOrEditor,
  },
  fields: [
    { name: 'title', type: 'text', label: '标题', required: true },
    slugField,
    {
      name: 'type',
      type: 'select',
      label: '类型',
      defaultValue: 'note',
      options: [
        { label: '学习笔记', value: 'note' },
        { label: '教程', value: 'tutorial' },
        { label: '工具心得', value: 'guide' },
      ],
    },
    { name: 'excerpt', type: 'textarea', label: '摘要', maxLength: 300 },
    { name: 'cover', type: 'upload', relationTo: 'media', label: '封面' },
    {
      name: 'externalUrl',
      type: 'text',
      label: '公众号原文链接',
      admin: {
        description:
          '填写公众号文章地址（mp.weixin.qq.com 开头）后，文章笔记列表会直接跳转公众号原文，站内正文可留空；站内全文文章则留空此字段。',
      },
      validate: (value: unknown) => {
        if (!value) return true
        if (typeof value !== 'string') return '链接格式不正确'
        try {
          const url = new URL(value)
          return ['http:', 'https:'].includes(url.protocol) || '请填写 http(s) 开头的完整链接'
        } catch {
          return '请填写完整链接，例如 https://mp.weixin.qq.com/s/xxx'
        }
      },
    },
    {
      name: 'content',
      type: 'textarea',
      label: '正文（Markdown）',
      admin: { rows: 24, description: '站内全文文章填写此栏；纯公众号外链文章可留空。' },
      validate: (value: unknown, { data }: { data?: Record<string, unknown> }) => {
        if (value) return true
        if (data?.externalUrl) return true
        return '站内正文与公众号原文链接至少填一个'
      },
    },
    {
      name: 'tags',
      type: 'relationship',
      relationTo: 'tags',
      label: '标签',
      hasMany: true,
    },
    featuredField,
    statusField,
    publishedAtField,
    {
      name: 'views',
      type: 'number',
      label: '阅读次数',
      defaultValue: 0,
      // 只由服务端自增，后台与 API 都不直接编辑
      access: { update: () => false },
      admin: { readOnly: true, position: 'sidebar', description: '详情页访问时自动累加' },
    },
    seoFields,
  ],
}
