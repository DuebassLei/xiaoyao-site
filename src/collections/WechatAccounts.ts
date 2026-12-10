import type { CollectionConfig } from 'payload'

import { isAdmin } from './access'

// 公众号推送账号：管理员在后台统一维护多个公众号凭证，
// 创作工作台只拿到账号名称，AppSecret 始终留在服务端。
export const WechatAccounts: CollectionConfig = {
  slug: 'wechat-accounts',
  labels: { singular: '公众号账号', plural: '公众号账号' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'appId', 'updatedAt'],
    group: '系统',
    description: '用于创作工作台的「推送微信」功能，可配置多个公众号，推送时选择其一。',
  },
  access: {
    read: isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: '账号名称',
      required: true,
      admin: { description: '推送时显示的选择名称，例如「小钥AI」。' },
    },
    {
      name: 'appId',
      type: 'text',
      label: 'AppID',
      required: true,
      validate: (value: unknown) =>
        /^wx[0-9a-zA-Z]{16}$/.test(String(value ?? '').trim()) ||
        'AppID 格式不正确，应为 wx 开头的 18 位字符。',
      admin: { description: '公众号后台「设置与开发 → 基本配置」获取。' },
    },
    {
      name: 'appSecret',
      type: 'text',
      label: 'AppSecret',
      required: true,
      admin: {
        description: '敏感信息，仅管理员可读；服务器出口 IP 需加入公众号 IP 白名单。',
        components: {
          // 后台脱敏显示，避免打开页面即看到明文
          Field: '/components/admin/SecretText#SecretText',
        },
      },
    },
  ],
}
