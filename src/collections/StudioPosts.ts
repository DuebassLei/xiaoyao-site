import type { CollectionConfig } from 'payload'

import { authenticated } from './access'

// 创作工作台草稿：仅作者本人（或 admin）可见，与文章笔记（Articles）完全独立。
type AccessUser = { id?: number | string; role?: string }
const ownerOrAdmin = ({ req }: { req: { user?: AccessUser | null } }) => {
  const user = req.user
  if (!user) return false
  if (user.role === 'admin') return true
  return { owner: { equals: user.id } }
}

export const StudioPosts: CollectionConfig = {
  slug: 'studio-posts',
  labels: { singular: '创作草稿', plural: '创作草稿' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'owner', 'updatedAt'],
    group: '创作',
    description: '创作工作台保存的草稿，仅作者本人可见。',
  },
  access: {
    read: ownerOrAdmin,
    create: authenticated,
    update: ownerOrAdmin,
    delete: ownerOrAdmin,
  },
  fields: [
    { name: 'title', type: 'text', label: '标题', required: true },
    {
      name: 'content',
      type: 'textarea',
      label: '正文（Markdown）',
      required: true,
      admin: { rows: 20 },
    },
    { name: 'style', type: 'text', label: '正文风格', defaultValue: 'std' },
    { name: 'theme', type: 'text', label: '配色', defaultValue: 'orange' },
    { name: 'customColor', type: 'text', label: '自定义配色' },
    { name: 'followCard', type: 'checkbox', label: '文末关注卡', defaultValue: false },
    { name: 'endMark', type: 'text', label: '尾签样式', defaultValue: 'none' },
    { name: 'imageFrame', type: 'text', label: '图框样式', defaultValue: 'default' },
    { name: 'brandAuthor', type: 'text', label: '署名' },
    { name: 'brandSlogan', type: 'text', label: '口号' },
    { name: 'bannerSpec', type: 'json', label: '开头横幅规格' },
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      label: '作者',
      required: true,
      access: { read: () => true },
    },
  ],
  // 创建/更新时强制归属当前用户，防止伪造 owner 越权
  hooks: {
    beforeOperation: [({ args, req }) => {
      const data = (args as { data?: Record<string, unknown> }).data
      if (data && req.user) data.owner = req.user.id
    }],
  },
}
