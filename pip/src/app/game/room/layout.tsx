import type { Metadata } from 'next'
import { contentSocial } from '@/config/site'

// The one route under /game whose link is made to be shared: a host's
// "Invite friends" sends `/game/room?code=…`. Everywhere else in /game keeps
// the root share card (see ../layout.tsx), but here that card told the friend
// "Real Texas Hold'em vs AI … no account needed", on a link to a table of
// people that takes a free account to join. The code is a query parameter, so
// the card cannot name the room; it can describe what the link is.
const title = '好友牌桌'
const description = '好友在 Pip 开了德州扑克牌桌，凭邀请码即可加入。注册免费，使用虚拟筹码。'

export const metadata: Metadata = {
  title: '好友牌桌 · Pip',
  description,
  ...contentSocial({ path: '/game/room', title, description, type: 'website' }),
}

export default function RoomLayout({ children }: { children: React.ReactNode }) {
  return children
}
