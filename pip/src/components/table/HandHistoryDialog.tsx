'use client'

import { ObservationReview } from './Observation'
import { Link2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { HandTimeline } from '@/components/HandTimeline'
import { useGame } from '@/store/game'
import { encodeHand } from '@/lib/handLink'
import { useMoney } from '@/lib/useMoney'
import { sound } from '@/lib/sound'
import { useCopied } from '@/lib/useCopied'

/** Reviewable timeline of the last completed hand. */
export function HandHistoryDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const free = useGame((s) => !!s.venue?.free)
  const record = useGame((s) => s.lastHand)
  const decisions = useGame((s) => s.lastDecisions)
  const venueName = useGame((s) => s.venue?.name)
  const money = useMoney()
  const [copied, copy] = useCopied()

  // The hand is IN the link — no server, no account, just a URL fragment. It
  // carries the whole table, so it opens as a review of this one hand.
  const share = () => {
    if (!record) return
    sound.play('tap')
    const url = `${location.origin}/hand#${encodeHand(record, { decisions, venueName })}`
    void navigator.clipboard?.writeText(url).then(() => copy())
  }

  // The close handler used to be the only thing that put this label back.
  // It clears itself now, so closing is just closing.
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>上一手</DialogTitle>
          <DialogDescription>
            {record
              ? `第 ${record.handNo} 手 · 盲注 ${money(record.smallBlind)}/${money(record.bigBlind)}`
              : '打完一手后，即可在这里回看。'}
          </DialogDescription>
        </DialogHeader>

        {record && (
          <>
            <div className="flex max-h-[60vh] min-h-0 flex-col gap-1 overflow-y-auto pt-1">
              <ObservationReview />
              <HandTimeline record={record} />
            </div>
            {!free && (
              <button
                onClick={share}
                className="mt-1 flex items-center justify-center gap-1.5 self-start rounded-full px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-foreground/5 hover:text-foreground"
              >
                <Link2 className="size-3.5" />
                {copied ? '链接已复制' : '分享这手牌'}
              </button>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
