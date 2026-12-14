import { brand, brandTitle } from '@/config/brand'
import type { CSSProperties } from 'react'
import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import '@/components/table/club.css'
import '@/components/club/shell.css'
import { TEXT_SCALE_BOOT_SCRIPT, TextScaleProvider } from '@/components/text-scale-provider'
import { AppBoot } from '@/components/AppBoot'
import { UpdatePrompt } from '@/components/UpdatePrompt'
import { InstallBanner } from '@/components/InstallBanner'
import { INSTALL_BOOT_SCRIPT } from '@/lib/installBanner'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_CLUB_ORIGIN || 'http://localhost:8788'),
  applicationName: brand.name,
  title: brandTitle,
  description: '在浏览器中与 AI 常客打德州扑克，使用虚拟筹码，无需注册。',
  appleWebApp: {
    capable: true,
    title: brand.name,
  },
}

export const viewport: Viewport = {
  themeColor: brand.surface,
  // Native-app feel: no pinch-zoom, and no auto-zoom when focusing an input.
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // Keep the standard safe-area opt-in. The installed iOS app uses the system
  // status bar style to avoid the viewport offset of black-translucent.
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="zh-CN"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
      style={
        {
          colorScheme: 'dark',
          '--brand-surface': brand.surface,
          '--brand-navy': brand.navy,
          '--brand-gold': brand.gold,
          '--brand-leather': brand.leather,
          '--brand-ivory': brand.ivory,
        } as CSSProperties
      }
    >
      <body className="text-foreground min-h-full">
        {/* Same trick for the text size setting: root font size before first
            paint, or every rem in the app reflows after hydration. */}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static, self-authored boot script */}
        <script dangerouslySetInnerHTML={{ __html: TEXT_SCALE_BOOT_SCRIPT }} />
        {/* Android's install offer can fire before hydration; this holds it
            for InstallBanner and counts the visit. */}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static, self-authored boot script */}
        <script dangerouslySetInnerHTML={{ __html: INSTALL_BOOT_SCRIPT }} />

        <InstallBanner />
        <TextScaleProvider>{children}</TextScaleProvider>
        <AppBoot />
        <UpdatePrompt />
      </body>
    </html>
  )
}
