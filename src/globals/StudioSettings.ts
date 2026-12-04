import type { GlobalConfig } from 'payload'

import { isAdminOrEditor } from '../collections/access'

// 创作工作台设置：图床配置。密钥敏感，整个 global 仅 admin/editor 可读写（前台公开接口读不到）。
export const StudioSettings: GlobalConfig = {
  slug: 'studio-settings',
  label: '创作设置',
  admin: { group: '系统' },
  access: {
    read: isAdminOrEditor,
    update: isAdminOrEditor,
  },
  fields: [
    {
      name: 'imageBedProvider',
      type: 'select',
      label: '图床服务',
      defaultValue: 'local',
      required: true,
      options: [
        { label: '本地媒体库（服务器 public/media）', value: 'local' },
        { label: 'Cloudinary', value: 'cloudinary' },
        { label: 'SM.MS 图床', value: 'smms' },
      ],
      admin: { description: '登录用户在创作工作台上传图片时使用的目标图床。' },
    },
    {
      type: 'collapsible',
      label: 'Cloudinary 配置',
      admin: { initCollapsed: true },
      fields: [
        { name: 'cloudinaryCloudName', type: 'text', label: 'Cloud Name' },
        { name: 'cloudinaryApiKey', type: 'text', label: 'API Key' },
        { name: 'cloudinaryApiSecret', type: 'text', label: 'API Secret', admin: { description: '敏感信息，仅管理员可读。' } },
      ],
    },
    {
      type: 'collapsible',
      label: 'SM.MS 配置',
      admin: { initCollapsed: true },
      fields: [
        { name: 'smmsToken', type: 'text', label: 'API Token', admin: { description: '在 https://sm.ms主页 注册后获取，敏感信息仅管理员可读。' } },
      ],
    },
  ],
}
