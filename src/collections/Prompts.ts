import type { CollectionConfig } from 'payload'

import { isAdminOrEditor, publishedOrAdmin } from './access'
import { publishedAtField, seoFields, slugField, sortField, statusField } from './fields'

export const Prompts: CollectionConfig = {
  slug: 'prompts',
  labels: { singular: '提示词', plural: '提示词' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'model', 'status', 'publishedAt'],
    group: '内容',
    description: '可复制的提示词库，按模型分类展示在 /prompts。',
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
    { name: 'description', type: 'textarea', label: '简介', maxLength: 300 },
    {
      name: 'prompt',
      type: 'textarea',
      label: '提示词正文',
      required: true,
      // Payload 默认 defaultMaxTextLength=40000，外部导入的长绘图提示词会超出，
      // 这里单独放宽提示词正文上限，避免批量导入时字段校验失败。
      maxLength: 100_000,
      admin: { rows: 16 },
    },
    {
      name: 'model',
      type: 'select',
      label: '适用模型',
      hasMany: true,
      options: [
        { label: '通用', value: 'general' },
        { label: 'ChatGPT', value: 'chatgpt' },
        { label: 'Claude', value: 'claude' },
        { label: 'Gemini', value: 'gemini' },
        { label: 'DeepSeek', value: 'deepseek' },
        { label: 'Midjourney', value: 'midjourney' },
        { label: '即梦 / 可灵', value: 'video' },
      ],
    },
    {
      name: 'tags',
      type: 'relationship',
      relationTo: 'tags',
      label: '标签',
      hasMany: true,
    },
    { name: 'exampleImage', type: 'upload', relationTo: 'media', label: '示例图' },
    {
      name: 'exampleImageUrl',
      type: 'text',
      label: '示例图链接',
      admin: { description: '图片直链（http/https，建议以 .jpg / .png / .webp 结尾），填写页面地址会无法预览。加载失败时前台会显示「在新窗口打开原图」兜底。' },
    },
    sortField,
    statusField,
    publishedAtField,
    seoFields,
  ],
}
