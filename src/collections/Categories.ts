import type { CollectionConfig } from 'payload'

import { anyone, isAdminOrEditor } from './access'
import { slugField, sortField } from './fields'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: '分类', plural: '分类' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug', 'sort'],
    group: '内容',
    description: '文章与工具使用的分类，前台分类页按此聚合。',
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
    { name: 'emoji', type: 'text', label: '图标 Emoji', defaultValue: '✦' },
    { name: 'description', type: 'textarea', label: '描述' },
    sortField,
  ],
}
