import type { Metadata } from 'next'

// App, not content: your own preferences, kept on your own device. Nothing to
// index (see src/app/stats/layout.tsx). `follow` stays on. No app banner: the
// store banners only go where installBannerRoute allows them.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: '设置 · AI Poker Club',
  description: '文字大小、音效、牌局与观察偏好。',
}

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return children
}
