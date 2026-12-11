import type { CollectionConfig } from 'payload'

import { isAdminOrEditor, publishedOrAdmin } from './access'
import { featuredField, publishedAtField, seoFields, slugField, sortField, statusField } from './fields'

export const Tools: CollectionConfig = {
  slug: 'tools',
  labels: { singular: 'AI 工具', plural: 'AI 工具' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'category', 'pricing', 'featured', 'status'],
    group: '内容',
    description: '收录的 AI 工具目录，发布后展示在 /tools。',
  },
  access: {
    read: publishedOrAdmin,
    create: isAdminOrEditor,
    update: isAdminOrEditor,
    delete: isAdminOrEditor,
  },
  fields: [
    { name: 'name', type: 'text', label: '名称', required: true },
    slugField,
    { name: 'tagline', type: 'text', label: '一句话介绍', required: true },
    { name: 'description', type: 'textarea', label: '详细介绍（支持 Markdown）' },
    { name: 'logo', type: 'upload', relationTo: 'media', label: 'Logo' },
    {
      name: 'website',
      type: 'text',
      label: '官网链接',
      required: true,
      admin: { description: '只放官网链接，不做代充、账号共享或返利链接' },
    },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'categories',
      label: '分类',
      required: true,
    },
    {
      name: 'tags',
      type: 'relationship',
      relationTo: 'tags',
      label: '标签',
      hasMany: true,
    },
    {
      name: 'pricing',
      type: 'select',
      label: '定价',
      defaultValue: 'freemium',
      options: [
        { label: '免费', value: 'free' },
        { label: '免费增值', value: 'freemium' },
        { label: '付费', value: 'paid' },
        { label: '开源', value: 'open-source' },
      ],
    },
    {
      name: 'platforms',
      type: 'select',
      label: '平台',
      hasMany: true,
      options: [
        { label: '网页', value: 'web' },
        { label: 'iOS', value: 'ios' },
        { label: 'Android', value: 'android' },
        { label: '桌面端', value: 'desktop' },
        { label: 'API', value: 'api' },
        { label: '浏览器插件', value: 'extension' },
      ],
    },
    {
      name: 'region',
      type: 'select',
      label: '地区',
      defaultValue: 'global',
      options: [
        { label: '国内', value: 'cn' },
        { label: '海外', value: 'global' },
      ],
    },
    featuredField,
    sortField,
    statusField,
    publishedAtField,
    seoFields,
  ],
}
