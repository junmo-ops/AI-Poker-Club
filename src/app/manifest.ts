import { brand, brandTitle } from '@/config/brand'
import type { MetadataRoute } from 'next'

// Metadata routes must opt in to static generation under `output: 'export'`.
export const dynamic = 'force-static'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: brandTitle,
    scope: '/',
    short_name: brand.name,
    lang: 'zh-CN',
    description: brand.slogan,
    // Installed app launches straight into the lobby, not the marketing page.
    id: '/game',
    start_url: '/game',
    display: 'standalone',
    categories: ['games'],
    orientation: 'portrait',
    background_color: brand.surface,
    theme_color: brand.surface,
    icons: [
      { src: '/icons/club-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/club-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/club-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
