import type { Field } from 'payload'

export const slugField: Field = {
  name: 'slug',
  type: 'text',
  label: 'URL 标识',
  required: true,
  unique: true,
  index: true,
  admin: {
    position: 'sidebar',
    description: '只使用英文、数字和连字符，例如 chatgpt、ai-writing',
  },
}

export const statusField: Field = {
  name: 'status',
  type: 'select',
  label: '状态',
  required: true,
  defaultValue: 'published',
  options: [
    { label: '草稿', value: 'draft' },
    { label: '已发布', value: 'published' },
  ],
  admin: { position: 'sidebar' },
}

export const publishedAtField: Field = {
  name: 'publishedAt',
  type: 'date',
  label: '发布时间',
  admin: {
    position: 'sidebar',
    date: { pickerAppearance: 'dayAndTime' },
  },
}

export const seoFields: Field = {
  type: 'collapsible',
  label: 'SEO',
  admin: { initCollapsed: true },
  fields: [
    { name: 'seoTitle', type: 'text', label: 'SEO 标题' },
    { name: 'seoDescription', type: 'textarea', label: 'SEO 描述', maxLength: 200 },
  ],
}

export const featuredField: Field = {
  name: 'featured',
  type: 'checkbox',
  label: '精选',
  defaultValue: false,
  admin: { position: 'sidebar' },
}

export const sortField: Field = {
  name: 'sort',
  type: 'number',
  label: '排序权重',
  defaultValue: 100,
  admin: {
    position: 'sidebar',
    description: '数字越小越靠前',
  },
}
