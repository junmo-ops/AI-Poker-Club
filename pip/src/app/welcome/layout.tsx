import type { Metadata } from 'next'

// The welcome flow: a new player's first four screens. App, not content.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: '欢迎加入 · AI Poker Club',
  description: '创建角色，开始第一局。',
}

export default function WelcomeLayout({ children }: { children: React.ReactNode }) {
  return children
}
