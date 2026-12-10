'use client'

import React from 'react'

import { useField } from '@payloadcms/ui'

/**
 * AppSecret 等敏感字段的脱敏展示：默认只显示掩码，点「显示」才临时查看。
 * 仍需管理员权限才能进入该页面，这里只解决「列表/详情页一眼可见明文」的问题。
 */
export const SecretText: React.FC<{ path?: string }> = ({ path }) => {
  const { value } = useField<string>({ path: path ?? 'appSecret' })
  const [visible, setVisible] = React.useState(false)

  const secret = value ?? ''
  const masked =
    secret.length > 8
      ? `${secret.slice(0, 4)}${'•'.repeat(Math.max(secret.length - 8, 6))}${secret.slice(-4)}`
      : '••••••••'

  return (
    <div style={{ alignItems: 'center', display: 'flex', gap: 8 }}>
      <code style={{ fontFamily: 'monospace', fontSize: 13 }}>{visible ? secret : masked}</code>
      {secret ? (
        <button
          type="button"
          onClick={() => setVisible(v => !v)}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--theme-elevation-500)',
            cursor: 'pointer',
            fontSize: 12,
            textDecoration: 'underline',
          }}
        >
          {visible ? '隐藏' : '显示'}
        </button>
      ) : null}
    </div>
  )
}
