'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { fetchMe, login as loginRequest, logout as logoutRequest, type StudioUser } from '@/lib/studio/auth'

export function UserMenu() {
  const [user, setUser] = useState<StudioUser | null>(null)
  const [ready, setReady] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchMe().then((me) => {
      setUser(me)
      setReady(true)
    })
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  useEffect(() => {
    if (!loginOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLoginOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = ''
    }
  }, [loginOpen])

  async function handleLogin() {
    if (busy || !email || !password) return
    setBusy(true)
    setError('')
    try {
      const me = await loginRequest(email, password)
      setUser(me)
      setLoginOpen(false)
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请检查邮箱和密码。')
    } finally {
      setBusy(false)
    }
  }

  async function handleLogout() {
    setMenuOpen(false)
    await logoutRequest()
    setUser(null)
  }

  if (!ready) return null

  // 已登录：默认头像（邮箱/姓名首字母）+ 下拉菜单
  if (user) {
    const label = user.name || user.email
    const initial = (label.trim()[0] || 'U').toUpperCase()
    return (
      <div ref={menuRef} className="relative hidden lg:block">
        <button
          type="button"
          onClick={() => setMenuOpen((value) => !value)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label="账号菜单"
          title={label}
          className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-line bg-primary-soft text-sm font-extrabold text-primary-ink transition hover:border-primary"
        >
          {initial}
        </button>

        {menuOpen && (
          <>
            <button
              type="button"
              aria-label="关闭账号菜单"
              onClick={() => setMenuOpen(false)}
              className="fixed inset-0 z-40 cursor-default"
            />
            <div
              role="menu"
              className="absolute right-0 top-full z-50 mt-2 w-56 rounded-2xl border border-line bg-white p-2 shadow-card"
            >
              <div className="border-b border-line px-3 pb-2.5 pt-1.5">
                <p className="truncate text-sm font-bold text-ink">{label}</p>
                <p className="mt-0.5 truncate text-xs text-muted">{user.email}</p>
              </div>
              <Link
                href="/studio"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="mt-1 flex items-center rounded-xl px-3 py-2 text-sm font-semibold text-body transition hover:bg-surface-soft hover:text-ink"
              >
                写作排版
              </Link>
              <Link
                href="/admin"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center rounded-xl px-3 py-2 text-sm font-semibold text-body transition hover:bg-surface-soft hover:text-ink"
              >
                管理后台
              </Link>
              <button
                type="button"
                role="menuitem"
                onClick={() => void handleLogout()}
                className="mt-1 flex w-full items-center border-t border-line px-3 pb-1.5 pt-3 text-left text-sm font-semibold text-muted transition hover:text-red-600 dark:hover:text-red-400"
              >
                退出登录
              </button>
            </div>
          </>
        )}
      </div>
    )
  }

  // 未登录：登录图标 + 弹窗
  async function handleLoginSubmit(event: React.FormEvent) {
    event.preventDefault()
    await handleLogin()
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setLoginOpen(true)}
        aria-haspopup="dialog"
        aria-label="登录"
        title="登录"
        className="hidden h-10 w-10 items-center justify-center rounded-full border-2 border-line bg-white text-body transition hover:border-primary hover:text-primary-ink lg:flex"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      </button>

      {loginOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <button
              type="button"
              aria-label="关闭登录弹窗"
              onClick={() => setLoginOpen(false)}
              className="absolute inset-0 cursor-default bg-ink/45 backdrop-blur-sm"
            />

            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="login-title"
              className="relative w-full max-w-xs rounded-2xl border border-line bg-white p-6 shadow-card"
            >
              <button
                type="button"
                onClick={() => setLoginOpen(false)}
                aria-label="关闭"
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-surface-soft hover:text-ink"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12" />
                  <path d="M18 6L6 18" />
                </svg>
              </button>

              <h2 id="login-title" className="text-center text-base font-extrabold tracking-tight">登录</h2>
              <p className="mt-1.5 text-center text-xs text-muted">登录后可使用云端草稿与图床</p>

              <form className="mt-5" onSubmit={e => { void handleLoginSubmit(e) }}>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="邮箱"
                  aria-label="邮箱"
                  className="h-10 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none placeholder:text-muted focus:border-primary"
                />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="密码"
                  aria-label="密码"
                  className="mt-2.5 h-10 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none placeholder:text-muted focus:border-primary"
                />
                {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
                <button
                  type="submit"
                  disabled={busy || !email || !password}
                  className="mt-4 h-10 w-full rounded-xl bg-primary text-sm font-bold text-on-primary transition hover:bg-primary-deep disabled:opacity-50"
                >
                  {busy ? '登录中…' : '登录'}
                </button>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
