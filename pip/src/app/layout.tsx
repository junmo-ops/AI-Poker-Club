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
    statusBarStyle: 'black-translucent',
  },
}

export const viewport: Viewport = {
  themeColor: brand.navy,
  // Native-app feel: no pinch-zoom, and no auto-zoom when focusing an input.
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // Lets the page draw behind the notch and the home bar and makes iOS report
  // env(safe-area-inset-*), which the store app pads by (globals.css). It has
  // to be in the tag Next renders: added to the tag from script after load, it
  // didn't stick, the insets read zero and the app's header sat under the
  // clock (checked in the simulator, 2026-10-07). On the website
  // nothing pads by the top inset outside the app, and the bottom inset only
  // feeds the action bars, which were written to clear the home bar anyway.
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
