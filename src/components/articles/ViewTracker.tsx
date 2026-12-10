'use client'

import { useEffect } from 'react'

/** 详情页挂载后静默上报一次阅读计数，失败不打扰用户。 */
export function ViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/articles/${encodeURIComponent(slug)}/view`, { method: 'POST', signal: controller.signal })
      .catch(() => {})
    return () => controller.abort()
  }, [slug])
  return null
}
