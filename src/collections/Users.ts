import type { CollectionConfig } from 'payload'

import { adminOrFirstUser, authenticated, isAdmin } from './access'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: '管理员', plural: '管理员' },
  auth: true,
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'name', 'role'],
    group: '系统',
    description: '后台管理员与编辑账号，仅管理员可删除。',
  },
  access: {
    create: adminOrFirstUser,
    read: authenticated,
    update: authenticated,
    delete: isAdmin,
  },
  fields: [
    { name: 'name', type: 'text', label: '昵称' },
    {
      name: 'role',
      type: 'select',
      label: '角色',
      required: true,
      defaultValue: 'admin',
      options: [
        { label: '管理员', value: 'admin' },
        { label: '编辑', value: 'editor' },
      ],
    },
  ],
}
