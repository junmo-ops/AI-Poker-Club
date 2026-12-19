import { brand } from '@/config/brand'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: `设置 · ${brand.name}`,
  description: '文字大小、音效、牌局与观察偏好。',
}

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return children
}
