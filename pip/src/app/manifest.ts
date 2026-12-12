import type { MetadataRoute } from 'next'

// Metadata routes must opt in to static generation under `output: 'export'`.
export const dynamic = 'force-static'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'AI Poker Club · AI 扑克俱乐部',
    scope: '/',
    short_name: 'AI 扑克俱乐部',
    lang: 'zh-CN',
    description: '自由选择 AI 对手，使用虚拟筹码玩德州扑克。',
    // Installed app launches straight into the lobby, not the marketing page.
    id: '/game',
    start_url: '/game',
    display: 'standalone',
    categories: ['games'],
    orientation: 'portrait',
    background_color: '#0a0a0b',
    theme_color: '#0a0a0b',
    icons: [
      { src: '/icons/club-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/club-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/club-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
