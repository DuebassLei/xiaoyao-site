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
      name: 'content',
      type: 'textarea',
      label: '正文（Markdown）',
      required: true,
      admin: { rows: 24 },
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
    seoFields,
  ],
}
