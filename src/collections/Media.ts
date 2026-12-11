import path from 'path'
import type { CollectionConfig } from 'payload'

import { anyone, isAdminOrEditor } from './access'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: '图片', plural: '图片' },
  admin: {
    group: '内容',
    defaultColumns: ['filename', 'alt', 'updatedAt'],
    description: '上传的图片会保存到 public/media，并自动生成缩略图与卡片尺寸。',
  },
  access: {
    read: anyone,
    create: isAdminOrEditor,
    update: isAdminOrEditor,
    delete: isAdminOrEditor,
  },
  upload: {
    staticDir: path.resolve(process.cwd(), 'public/media'),
    mimeTypes: ['image/*'],
    imageSizes: [
      { name: 'thumbnail', width: 480, height: 480, position: 'centre' },
      { name: 'card', width: 1200, height: 800, position: 'centre' },
    ],
  },
  fields: [
    { name: 'alt', type: 'text', label: '图片说明' },
    { name: 'caption', type: 'text', label: '备注' },
  ],
}
