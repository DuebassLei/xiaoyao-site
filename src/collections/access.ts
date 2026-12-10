import type { Access } from 'payload'

type Role = 'admin' | 'editor'

const roleOf = (user: unknown): Role | undefined =>
  (user as { role?: Role } | null | undefined)?.role

export const anyone: Access = () => true

export const authenticated: Access = ({ req: { user } }) => Boolean(user)

export const isAdmin: Access = ({ req: { user } }) => roleOf(user) === 'admin'

export const isAdminOrEditor: Access = ({ req: { user } }) => {
  const role = roleOf(user)
  return role === 'admin' || role === 'editor'
}

// 未登录时仅在「系统里还没有任何用户」时放行（首次初始化），
// 之后的创建只能由 admin 操作；否则任何人都能 POST /api/users 注册管理员。
export const adminOrFirstUser: Access = async ({ req }) => {
  const { user } = req
  if (user) return roleOf(user) === 'admin'
  const { totalDocs } = await req.payload.count({ collection: 'users' })
  return totalDocs === 0
}

export const publishedOrAdmin: Access = ({ req: { user } }) => {
  if (user) return true
  return { status: { equals: 'published' } }
}
