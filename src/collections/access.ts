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

export const adminOrFirstUser: Access = ({ req: { user } }) =>
  !user || roleOf(user) === 'admin'

export const publishedOrAdmin: Access = ({ req: { user } }) => {
  if (user) return true
  return { status: { equals: 'published' } }
}
