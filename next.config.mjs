import { withPayload } from '@payloadcms/next/withPayload'

// 仅在 Docker 低内存构建时启用，避免影响本地开发体验。
const lowMemoryBuild = process.env.DOCKER_LOW_MEMORY_BUILD === '1'

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [],
  },
  ...(lowMemoryBuild
    ? {
        // “Generating static pages”阶段会为每个预渲染页面生成 source map，是构建内存峰值大头；
        // 生产构建不需要它，关掉可显著降低该阶段内存。
        enablePrerenderSourceMaps: false,
        experimental: {
          cpus: 1, // 静态生成 / 预渲染只用 1 个 worker 进程
          staticGenerationMaxConcurrency: 1, // 每个 worker 同时只处理 1 个页面
          staticGenerationMinPagesPerWorker: 100000, // 页面不多时复用同一 worker，不再派生新进程
        },
      }
    : {}),
}

export default withPayload(nextConfig)
