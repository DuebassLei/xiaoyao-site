'use client'

import React from 'react'

import { FieldDescription, FieldError, FieldLabel, useField } from '@payloadcms/ui'
import type { TextFieldClientComponent, Validate } from 'payload'

/**
 * 敏感字段（AppSecret / 图床密钥）的可编辑掩码输入框。
 *
 * 默认以密码形式显示，点击「显示」临时查看明文；仍然可以正常录入和修改，
 * 避免原实现只能查看、无法新建或更新密钥的问题。字段值本身按明文存储，
 * 页面权限由集合/全局的 access 控制。
 */
export const SecretText: TextFieldClientComponent = ({ field, path, readOnly, validate }) => {
  const [visible, setVisible] = React.useState(false)

  const { maxLength, minLength, required } = field

  // 与 Payload 默认 TextField 一致：把字段级校验透传给 useField，
  // 否则自定义 Field 会绕过必填、长度等客户端校验。
  const memoizedValidate: Validate = React.useCallback(
    (value, options) => {
      if (typeof validate === 'function') {
        return validate(
          value,
          {
            ...options,
            maxLength,
            minLength,
            required,
            type: field.type ?? 'text',
          } as Parameters<typeof validate>[1],
        )
      }
      return true
    },
    [validate, maxLength, minLength, required],
  )

  const { disabled, setValue, showError, value } = useField<string>({
    path,
    validate: memoizedValidate,
  })

  const description =
    typeof field.admin?.description === 'string'
      ? field.admin.description
      : typeof field.admin?.description === 'object' && field.admin.description !== null
        ? field.admin.description
        : undefined

  const inputId = `field-${path.replace(/\./g, '__')}`

  return (
    <div className="field-type text xy-secret">
      <FieldLabel htmlFor={inputId} label={field.label} path={path} required={field.required} />
      <div className="field-type__wrap">
        <FieldError path={path} showError={showError} />
        <div className="xy-secret__control">
          <input
            autoComplete="off"
            disabled={disabled || readOnly}
            id={inputId}
            name={path}
            onChange={event => setValue(event.target.value)}
            type={visible ? 'text' : 'password'}
            value={typeof value === 'string' ? value : ''}
          />
          <button
            type="button"
            className="xy-secret__toggle"
            onClick={() => setVisible(current => !current)}
            aria-label={visible ? '隐藏密钥' : '显示密钥'}
          >
            {visible ? '隐藏' : '显示'}
          </button>
        </div>
      </div>
      <FieldDescription description={description} path={path} />
    </div>
  )
}
