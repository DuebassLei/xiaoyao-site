// 创作工作台登录态：复用 Payload Users 集合的 REST 认证（cookie 同源自动携带）。
// 未登录 → 本地模式（IndexedDB + base64 图片）；登录 → 云端模式（StudioPosts + 图床上传）。

export type StudioUser = {
  id: number | string
  email: string
  name?: string
  role?: string
}

export async function fetchMe(): Promise<StudioUser | null> {
  try {
    const res = await fetch('/api/users/me', { credentials: 'include', cache: 'no-store' })
    if (!res.ok) return null
    const data = (await res.json()) as { user?: StudioUser | null }
    return data.user ?? null
  } catch {
    return null
  }
}

export async function login(email: string, password: string): Promise<StudioUser> {
  const res = await fetch('/api/users/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const data = (await res.json().catch(() => null)) as { user?: StudioUser; errors?: { message?: string }[] } | null
  if (!res.ok || !data?.user) {
    throw new Error(data?.errors?.[0]?.message || '登录失败，请检查邮箱和密码。')
  }
  return data.user
}

export async function logout(): Promise<void> {
  try {
    await fetch('/api/users/logout', { method: 'POST', credentials: 'include' })
  } catch {
    // 忽略登出网络错误，本地状态照常清理
  }
}

export type ImageBedInfo = { provider: string }

/** 查询当前图床配置（不含密钥），登录后用于上传与 UI 提示。 */
export async function fetchImageBed(): Promise<ImageBedInfo | null> {
  try {
    const res = await fetch('/api/studio/upload', { credentials: 'include', cache: 'no-store' })
    if (!res.ok) return null
    return (await res.json()) as ImageBedInfo
  } catch {
    return null
  }
}

/** 上传图片到图床（登录态），返回可访问 URL。 */
export async function uploadImage(file: File, alt = ''): Promise<string> {
  const form = new FormData()
  form.set('file', file)
  if (alt) form.set('alt', alt)
  const res = await fetch('/api/studio/upload', { method: 'POST', credentials: 'include', body: form })
  const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null
  if (!res.ok || !data?.url) throw new Error(data?.error || '图片上传失败，请重试。')
  return data.url
}
