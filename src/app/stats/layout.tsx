import { brand } from '@/config/brand'
import type { Metadata } from 'next'
export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: `战绩 · ${brand.name}`,
  description: '保存在浏览器中的个人战绩。',
}

export default function StatsLayout({ children }: { children: React.ReactNode }) {
  return children
}
