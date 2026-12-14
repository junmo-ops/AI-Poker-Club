import { Shell } from '@/components/club/Shell'
import { DisplayGroup, SoundGroup, TableGroup } from '@/components/settings/sections'
export default function Settings() {
  return (
    <Shell title="游戏设置" back="/game/me">
      <div className="grid gap-6">
        <DisplayGroup />
        <SoundGroup />
        <TableGroup />
      </div>
    </Shell>
  )
}
