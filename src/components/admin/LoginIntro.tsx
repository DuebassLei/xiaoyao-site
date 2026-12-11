import React from 'react'

/** 登录页 Logo 下方的说明卡片，仅用于提示后台用途，不参与鉴权。 */
export function LoginIntro() {
  return (
    <div className="xy-login-intro">
      <p className="xy-login-intro__title">内容管理后台</p>
      <p className="xy-login-intro__desc">
        仅限站点管理员与编辑登录。发布文章、提示词或作品后，前台会在保存时自动刷新缓存。
      </p>
    </div>
  )
}
