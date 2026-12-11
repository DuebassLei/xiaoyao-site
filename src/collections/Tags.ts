import type { CollectionConfig } from 'payload'

import { anyone, isAdminOrEditor } from './access'
import { slugField } from './fields'

export const Tags: CollectionConfig = {
  slug: 'tags',
  labels: { singular: '标签', plural: '标签' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug'],
    group: '内容',
    description: '内容标签，用于筛选与关联推荐。',
  },
  access: {
    read: anyone,
    create: isAdminOrEditor,
    update: isAdminOrEditor,
    delete: isAdminOrEditor,
  },
  fields: [
    { name: 'name', type: 'text', label: '名称', required: true },
    slugField,
  ],
}
