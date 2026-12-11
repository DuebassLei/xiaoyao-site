import type { CollectionConfig } from 'payload'

import { isAdminOrEditor, publishedOrAdmin } from './access'
import { slugField, sortField, statusField } from './fields'

export const ResourceCategories: CollectionConfig = {
  slug: 'resource-categories',
  labels: { singular: '资源分类', plural: '资源分类' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'parent', 'sort', 'status'],
    group: '资源导航',
    description: '资源导航的一级/二级分类，决定前台分组顺序。',
  },
  access: {
    read: publishedOrAdmin,
    create: isAdminOrEditor,
    update: isAdminOrEditor,
    delete: isAdminOrEditor,
  },
  fields: [
    { name: 'name', type: 'text', label: '分类名称', required: true },
    slugField,
    {
      name: 'icon',
      type: 'text',
      label: '图标 Emoji',
      defaultValue: '🔗',
      admin: { description: '例如 🎬 🎵 🛠️' },
    },
    { name: 'description', type: 'textarea', label: '分类描述' },
    {
      name: 'parent',
      type: 'relationship',
      relationTo: 'resource-categories',
      label: '上级分类',
      admin: {
        description: '留空表示一级分类；二级分类请选择所属的一级分类（最多两级）',
      },
    },
    sortField,
    statusField,
  ],
}
