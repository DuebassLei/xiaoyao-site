import { NextResponse } from 'next/server'

import { clientKey, rateLimit } from '@/lib/rate-limit'

/**
 * 针对 Payload 登录接口的防爆破限流：同一 IP 每分钟最多 10 次登录尝试。
 * 只拦截 POST /api/users/login 与 /api/users/login（含 -payload 前缀路由）。
 */
export function middleware(request: Request) {
  const { pathname } = new URL(request.url)
  if (!pathname.endsWith('/login')) {
    return NextResponse.next()
  }

  const limit = rateLimit(clientKey(request), 'login', 10, 60_000)
  if (!limit.ok) {
    return NextResponse.json(
      { message: `尝试过于频繁，请 ${limit.retryAfterSeconds} 秒后再试。` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    )
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/api/users/:path*'],
}
