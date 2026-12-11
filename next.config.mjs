import { withPayload } from '@payloadcms/next/withPayload'

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [],
  },
  // 仅 Docker 构建时降低并发，避免影响本地开发。
  ...(process.env.DOCKER_LOW_MEMORY_BUILD === '1'
    ? {
        experimental: {
          cpus: 1,
          staticGenerationMaxConcurrency: 1,
        },
      }
    : {}),
}

export default withPayload(nextConfig)
