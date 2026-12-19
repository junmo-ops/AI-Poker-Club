'use client'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { PlayingCard } from '@/components/PlayingCard'
import { cardFromString } from '@/lib/poker/cards'

// Poker hands, best → worst, each with a five-card example.
const HANDS: { name: string; made: string; cards: string[] }[] = [
  {
    name: '皇家同花顺',
    made: '同花色的 A、K、Q、J、10。',
    cards: ['Ah', 'Kh', 'Qh', 'Jh', 'Th'],
  },
  {
    name: '同花顺',
    made: '同花色的五张连续牌。',
    cards: ['9s', '8s', '7s', '6s', '5s'],
  },
  {
    name: '四条',
    made: '四张点数相同的牌。',
    cards: ['Qc', 'Qd', 'Qh', 'Qs', '4h'],
  },
  {
    name: '葫芦',
    made: '三条加一对。',
    cards: ['Jh', 'Jd', 'Js', '8c', '8h'],
  },
  {
    name: '同花',
    made: '五张花色相同的牌。',
    cards: ['Kd', 'Td', '8d', '5d', '2d'],
  },
  {
    name: '顺子',
    made: '五张点数连续的牌。',
    cards: ['9c', '8d', '7h', '6s', '5c'],
  },
  {
    name: '三条',
    made: '三张点数相同的牌。',
    cards: ['7h', '7d', '7s', 'Kc', '2d'],
  },
  { name: '两对', made: '两组点数不同的对子。', cards: ['Ah', 'Ad', '9s', '9c', '4h'] },
  { name: '一对', made: '两张点数相同的牌。', cards: ['Th', 'Td', 'Ks', '6c', '3d'] },
  {
    name: '高牌',
    made: '以上都没有，比最大的一张牌。',
    cards: ['Ah', 'Qd', '9s', '6c', '2d'],
  },
]

export function HandsHelpDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>牌型大小</DialogTitle>
          <DialogDescription>从大到小排列。</DialogDescription>
        </DialogHeader>

        <div className="-mx-1 flex max-h-[65vh] min-h-0 flex-col gap-2 overflow-y-auto px-1 pt-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {HANDS.map((hand, i) => (
            <div
              key={hand.name}
              className="flex items-center gap-3 rounded-xl bg-foreground/[0.03] p-2.5"
            >
              <div className="flex shrink-0 gap-0.5">
                {hand.cards.map((c, j) => (
                  <PlayingCard key={j} card={cardFromString(c)} size="xs" />
                ))}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium">
                  <span className="text-muted-foreground">{i + 1}.</span> {hand.name}
                </div>
                <p className="text-xs leading-snug text-muted-foreground">{hand.made}</p>
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
