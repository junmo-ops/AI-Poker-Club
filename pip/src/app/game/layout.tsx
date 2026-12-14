import { brandTitle } from '@/config/brand'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: brandTitle,
  description: '选择牌桌，入座开局。虚拟筹码，无广告。',
}

export default function GameLayout({ children }: { children: React.ReactNode }) {
  return children
}
