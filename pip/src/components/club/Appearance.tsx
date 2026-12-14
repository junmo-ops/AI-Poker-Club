'use client'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useProfile } from '@/store/profile'
import { ALL_CARD_BACKS } from '@/config/cardBacks'
import { TABLE_FINISHES, DECK_FACES } from '@/config/cosmetics'
import { sound } from '@/lib/sound'
import { AVATAR_RINGS, DEALER_BUTTONS, SOUND_PACKS, soundPackById } from '@/config/cosmetics'
export function Appearance({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const p = useProfile()
  function picker(
    title: string,
    value: string | null,
    items: readonly { id: string; name: string }[],
    pick: (id: string) => void,
    reset?: string,
  ) {
    return (
      <label className="flex items-center justify-between gap-4 text-sm">
        {title}
        <select
          value={value ?? ''}
          className="w-3/5 rounded-lg bg-background p-3"
          onChange={(e) => pick(e.target.value)}
        >
          {reset && <option value="">{reset}</option>}
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name.replaceAll('Pip', '经典')}
            </option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>牌桌外观</DialogTitle>
        </DialogHeader>
        {picker(
          '桌布',
          p.tableFinish,
          TABLE_FINISHES,
          (id) => p.setTableFinish(id || null),
          '深蓝绒布',
        )}
        {picker('牌背', p.cardBack, ALL_CARD_BACKS, p.setCardBack)}
        {picker(
          '牌面',
          p.deckFace,
          [{ id: 'classic', name: '经典' }, ...DECK_FACES],
          p.setDeckFace,
        )}
        {picker('头像框', p.avatarRing, AVATAR_RINGS, (id) => p.setAvatarRing(id || null), '默认')}
        {picker('庄家标记', p.dealerButton, DEALER_BUTTONS, p.setDealerButton)}
        {picker('电子音色', p.soundPack, SOUND_PACKS, (id) => {
          p.setSoundPack(id)
          sound.setPack(soundPackById(id))
        })}
      </DialogContent>
    </Dialog>
  )
}
