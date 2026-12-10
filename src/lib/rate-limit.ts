// 极简内存限流器：按「标识 + 动作」做固定窗口计数。
// 单进程部署（docker-compose 单容器）够用；若未来横向扩容需换成 Redis 等共享存储。
type Bucket = { count: number; resetAt: number }

const buckets = new Map<string, Bucket>()

// 定期清理过期桶，避免 Map 无限增长
const CLEANUP_INTERVAL = 60 * 60 * 1000
let lastCleanup = Date.now()

function cleanup(now: number) {
  if (now - lastCleanup < CLEANUP_INTERVAL) return
  lastCleanup = now
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key)
  }
}

export type RateLimitResult = {
  ok: boolean
  remaining: number
  retryAfterSeconds: number
}

/**
 * @param key    唯一标识（如 userId 或 IP）
 * @param action 动作名（区分不同接口的配额）
 * @param limit  窗口内允许的最大次数
 * @param windowMs 窗口时长（毫秒）
 */
export function rateLimit(
  key: string,
  action: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now()
  cleanup(now)

  const id = `${action}:${key}`
  const bucket = buckets.get(id)

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(id, { count: 1, resetAt: now + windowMs })
    return { ok: true, remaining: limit - 1, retryAfterSeconds: 0 }
  }

  if (bucket.count >= limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
    }
  }

  bucket.count += 1
  return { ok: true, remaining: limit - bucket.count, retryAfterSeconds: 0 }
}

/** 从请求中提取客户端标识：优先登录用户 ID，否则用转发 IP。 */
export function clientKey(request: Request, userId?: string | number): string {
  if (userId) return String(userId)
  const forwarded = request.headers.get('x-forwarded-for')
  const ip = forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'
  return ip
}
