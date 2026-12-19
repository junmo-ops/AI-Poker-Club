import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'

import { brand } from '@/config/brand'

export const ogSize = { width: 1200, height: 630 }
export const ogContentType = 'image/png'

// Geist, vendored as .woff in src/app/_fonts (Satori supports woff/ttf/otf, not
// woff2). Read lazily at build time from the project cwd — deterministic, no
// network, and no filesystem work at module load (which would run on unrelated
// route prerenders and break them).
function loadFonts() {
  const read = (f: string) => readFileSync(join(process.cwd(), 'src/app/_fonts', f))
  return [
    { name: 'Geist', data: read('Geist-600.woff'), weight: 600 as const, style: 'normal' as const },
    { name: 'Geist', data: read('Geist-400.woff'), weight: 400 as const, style: 'normal' as const },
  ]
}

export function ogImage() {
  const icon = readFileSync(join(process.cwd(), 'public/icons/club-512.png'))
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 52,
        width: '100%',
        height: '100%',
        backgroundColor: brand.navy,
      }}
    >
      <img
        width={280}
        height={280}
        style={{ borderRadius: 56 }}
        src={`data:image/png;base64,${icon.toString('base64')}`}
        alt=""
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, fontFamily: 'Geist' }}>
        <span style={{ fontSize: 88, fontWeight: 600, color: brand.gold }}>{brand.english}</span>
        <span style={{ fontSize: 32, color: brand.ivory }}>Single-player Texas Hold’em</span>
      </div>
    </div>,
    { ...ogSize, fonts: loadFonts() },
  )
}
