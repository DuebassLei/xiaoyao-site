import type { CollectionConfig } from 'payload'

import { isAdminOrEditor, publishedOrAdmin } from './access'
import { featuredField, publishedAtField, seoFields, slugField, sortField, statusField } from './fields'

export const Resources: CollectionConfig = {
  slug: 'resources',
  labels: { singular: '资源', plural: '资源' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'featured', 'status', 'sort'],
    group: '资源导航',
    description: '资源导航条目，发布后展示在 /resources。',
  },
  access: {
    read: publishedOrAdmin,
    create: isAdminOrEditor,
    update: isAdminOrEditor,
    delete: isAdminOrEditor,
  },
  fields: [
    { name: 'title', type: 'text', label: '资源名称', required: true },
    slugField,
    {
      name: 'url',
      type: 'text',
      label: '资源链接',
      required: true,
      admin: { description: '详情页的「前往访问」按钮会跳转到这个地址，只支持 http/https' },
      validate: (value: string | null | undefined) => {
        if (!value) return '请填写资源链接'
        try {
          const url = new URL(value)
          if (!['http:', 'https:'].includes(url.protocol)) return '只支持 http/https 链接'
          return true
        } catch {
          return '链接格式不正确，请填写完整网址（含 https://）'
        }
      },
    },
    { name: 'description', type: 'textarea', label: '一句话简介' },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'resource-categories',
      label: '所属分类',
      required: true,
    },
    { name: 'logo', type: 'upload', relationTo: 'media', label: '图标（可选）' },
    featuredField,
    sortField,
    statusField,
    publishedAtField,
    seoFields,
  ],
}
