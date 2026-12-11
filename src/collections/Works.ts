import type { CollectionConfig } from 'payload'

import { isAdminOrEditor, publishedOrAdmin } from './access'
import { featuredField, publishedAtField, seoFields, slugField, sortField, statusField } from './fields'

const httpUrl = (value: unknown) => {
  if (!value) return '请填写作品访问地址'
  if (typeof value !== 'string') return '链接格式不正确'
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) || '请填写 http(s) 开头的完整链接'
  } catch {
    return '请填写完整链接，例如 https://example.com'
  }
}

export const Works: CollectionConfig = {
  slug: 'works',
  labels: { singular: '作品', plural: '作品集' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'kind', 'year', 'featured', 'status'],
    group: '内容',
    description: '作品集条目，发布后展示在 /works。',
  },
  access: {
    read: publishedOrAdmin,
    create: isAdminOrEditor,
    update: isAdminOrEditor,
    delete: isAdminOrEditor,
  },
  fields: [
    { name: 'name', type: 'text', label: '作品名称', required: true },
    slugField,
    {
      name: 'tagline',
      type: 'text',
      label: '一句话介绍',
      admin: { description: '显示在作品名称下方，一两句话说明这个作品做了什么' },
    },
    {
      name: 'cover',
      type: 'upload',
      relationTo: 'media',
      label: '预览图',
      admin: {
        description: '建议 16:10 横图，最小宽度 1200px；留空时前台显示渐变占位图。',
      },
    },
    {
      name: 'url',
      type: 'text',
      label: '作品地址',
      required: true,
      validate: httpUrl,
      admin: {
        description: '作品可访问的完整链接，例如 https://demo.example.com；前台按钮会新窗口打开。',
      },
    },
    {
      name: 'kind',
      type: 'select',
      label: '作品类型',
      defaultValue: 'website',
      options: [
        { label: '网站 / 网页应用', value: 'website' },
        { label: '微信小程序', value: 'miniprogram' },
        { label: '开源项目', value: 'open-source' },
        { label: '设计 / 视觉作品', value: 'design' },
        { label: '其他', value: 'other' },
      ],
    },
    {
      name: 'tech',
      type: 'text',
      label: '技术栈 / 关键词',
      hasMany: true,
      admin: { description: '按回车添加多个，例如 Next.js、Payload、Tailwind CSS' },
    },
    {
      name: 'year',
      type: 'text',
      label: '完成年份',
      admin: { position: 'sidebar', description: '例如 2026' },
    },
    { name: 'description', type: 'textarea', label: '作品介绍（支持 Markdown）' },
    {
      name: 'gallery',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
      label: '详情图集',
      admin: { description: '可选，详情页会依次展示这些截图。' },
    },
    featuredField,
    sortField,
    statusField,
    publishedAtField,
    seoFields,
  ],
}
