import { brand } from '@/config/brand'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: `牌桌 · ${brand.name}`,
  description: '入座开局，虚拟筹码，无广告。',
}

export default function PlayLayout({ children }: { children: React.ReactNode }) {
  return children
}
