import { VENUES } from '@/config/venues'
import { VenueBrowser } from '@/components/menu/VenueBrowser'

// The venue ladder — its own page off the main menu.
export default function Page() {
  return (
    <VenueBrowser
      title="牌场"
      subtitle="十场晋级赛，从轻松的好友车库到严苛的主赛事。"
      venues={VENUES}
      tiered
    />
  )
}
