import type { CollectionConfig } from 'payload'

import { isAdminOrEditor, publishedOrAdmin } from './access'
import { seoFields, slugField, statusField } from './fields'

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: '单页', plural: '单页' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'status'],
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
      name: 'content',
      type: 'textarea',
      label: '正文（Markdown）',
      required: true,
      admin: { rows: 20 },
    },
    statusField,
    seoFields,
  ],
}
