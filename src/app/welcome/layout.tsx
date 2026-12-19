import { brand } from '@/config/brand'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: `欢迎加入 · ${brand.name}`,
  description: '创建角色，开始第一局。',
}

export default function WelcomeLayout({ children }: { children: React.ReactNode }) {
  return children
}
