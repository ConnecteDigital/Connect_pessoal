import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // permite vários `next dev` em paralelo sem brigar pela pasta .next
  distDir: process.env.NEXT_DIST_DIR || '.next',
  async headers() {
    return [
      {
        // service worker das notificações: sempre a versão nova
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
        ],
      },
    ]
  },
}

export default nextConfig
