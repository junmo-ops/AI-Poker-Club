import { ogContentType, ogImage, ogSize } from '@/lib/og'

export const dynamic = 'force-static'
export const alt = 'AI Poker Club'
export const size = ogSize
export const contentType = ogContentType

export default function Image() {
  return ogImage({
    eyebrow: 'SINGLE-PLAYER TEXAS HOLD’EM',
    lines: ['AI Poker', 'Club'],
    subtitle: 'Texas Hold’em with familiar faces. Play chips only. No account needed.',
  })
}
