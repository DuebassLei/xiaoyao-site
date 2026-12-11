import type { Condition, GlobalConfig } from 'payload'

import { isAdminOrEditor } from '../collections/access'

// Payload 的 condition 签名是 (data, siblingData, args)，
// 第一个参数就是当前文档数据，不能写成 ({ data }) => data.xxx。
const isCloudinary: Condition = data => data?.imageBedProvider === 'cloudinary'

const isSmms: Condition = data => data?.imageBedProvider === 'smms'

// 创作工作台设置：图床配置。密钥敏感，整个 global 仅 admin/editor 可读写（前台公开接口读不到）。
export const StudioSettings: GlobalConfig = {
  slug: 'studio-settings',
  label: '创作设置',
  admin: {
    group: '系统',
    description: '创作工作台上传图片时使用的图床。只有选中的图床配置需要填写，其余配置会自动隐藏。',
  },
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
      admin: {
        description:
          '默认使用本地媒体库，图片会进入「图片」集合并保存到 public/media；切换为第三方图床后，新上传的图片不再占用服务器空间。',
      },
    },
    {
      type: 'collapsible',
      label: 'Cloudinary 配置',
      admin: {
        initCollapsed: false,
        condition: isCloudinary,
        description: '在 Cloudinary 控制台「Dashboard → API Keys」中获取以下三项。',
      },
      fields: [
        { name: 'cloudinaryCloudName', type: 'text', label: 'Cloud Name' },
        { name: 'cloudinaryApiKey', type: 'text', label: 'API Key' },
        {
          name: 'cloudinaryApiSecret',
          type: 'text',
          label: 'API Secret',
          admin: {
            description: '敏感信息，仅管理员与编辑可读；保存后默认掩码显示，点击「显示」可临时查看。',
            components: {
              Field: '/components/admin/SecretText#SecretText',
            },
          },
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'SM.MS 配置',
      admin: {
        initCollapsed: false,
        condition: isSmms,
        description: '在 SM.MS 个人中心生成 API Token 后填入。',
      },
      fields: [
        {
          name: 'smmsToken',
          type: 'text',
          label: 'API Token',
          admin: {
            description: '敏感信息，仅管理员与编辑可读；保存后默认掩码显示，点击「显示」可临时查看。',
            components: {
              Field: '/components/admin/SecretText#SecretText',
            },
          },
        },
      ],
    },
  ],
}
