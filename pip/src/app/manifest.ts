import type { MetadataRoute } from 'next'

// Metadata routes must opt in to static generation under `output: 'export'`.
export const dynamic = 'force-static'

// The PWA manifest — served at /manifest.webmanifest and linked automatically.
// Installing Pip matters beyond convenience: installed web apps are exempt from
// Safari's 7-day script-storage eviction, which protects the local profile.
// Chrome shows at most five screenshots on Android and eight on desktop, in
// order, and since Chrome 109 it shows only `wide` on desktop and ignores
// `wide` entirely on Android — so the two sets are separate files, not one set
// resized. Every screenshot of a form factor must share an aspect ratio or the
// odd one out is dropped. Both sets are 16:9, which also clears Play's 2x
// long-side limit. They must be served from playpip.io: an off-domain URL fails
// the pwa.directory check and may not render in the install dialog either.
// `label` is what a screen reader announces there.
const SCREENSHOTS: MetadataRoute.Manifest['screenshots'] = [
  {
    src: '/screenshots/phone-1-table.png',
    sizes: '1080x1920',
    type: 'image/png',
    form_factor: 'narrow',
    label: '小酒馆牌局：桌上有四张公共牌，你的胜率为 92%，可弃牌、过牌或下注。',
  },
  {
    src: '/screenshots/phone-2-opponent.png',
    sizes: '1080x1920',
    type: 'image/png',
    form_factor: 'narrow',
    label: '伊莱恩的资料：松凶型牌手，显示筹码、牌风和同桌的 14 手记录。',
  },
  {
    src: '/screenshots/phone-3-venues.png',
    sizes: '1080x1920',
    type: 'image/png',
    form_factor: 'narrow',
    label: '晋级赛列表：每张牌场卡片都列有买入额和冠军奖金。',
  },
  {
    src: '/screenshots/phone-4-home.png',
    sizes: '1080x1920',
    type: 'image/png',
    form_factor: 'narrow',
    label: '大厅：显示 18,420 筹码、下一场晋级赛、常规桌和晋级进度。',
  },
  {
    src: '/screenshots/phone-5-cash.png',
    sizes: '1080x1920',
    type: 'image/png',
    form_factor: 'narrow',
    label: '常规桌列表：从 1/2 盲注起，列出座位数、筹码深度和买入额。',
  },
  {
    src: '/screenshots/desktop-1-table.png',
    sizes: '1920x1080',
    type: 'image/png',
    form_factor: 'wide',
    label: '棋牌室牌局：桌上有四张公共牌，底池 4,781，一名对手全下。可弃牌、跟注或加注。',
  },
  {
    src: '/screenshots/desktop-2-opponent.png',
    sizes: '1920x1080',
    type: 'image/png',
    form_factor: 'wide',
    label: '罗莎的资料：松弱型牌手，显示筹码、牌风和同桌的 14 手记录。',
  },
  {
    src: '/screenshots/desktop-3-venues.png',
    sizes: '1920x1080',
    type: 'image/png',
    form_factor: 'wide',
    label: '宽屏晋级赛列表：从好友车库到蒙特卡洛，显示十个牌场中的八个。',
  },
]

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'pip',
    short_name: 'pip',
    lang: 'zh-CN',
    description: '单人德州扑克，使用虚拟筹码，无需注册。',
    // Installed app launches straight into the lobby, not the marketing page.
    id: '/game',
    start_url: '/game',
    display: 'standalone',
    categories: ['games'],
    orientation: 'portrait',
    background_color: '#0a0a0b',
    theme_color: '#0a0a0b',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/icon-512-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    screenshots: SCREENSHOTS,
  }
}
