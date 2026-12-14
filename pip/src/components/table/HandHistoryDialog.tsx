'use client'

import { ObservationReview } from './Observation'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { HandTimeline } from '@/components/HandTimeline'
import { useGame } from '@/store/game'
import { useMoney } from '@/lib/useMoney'

/** Reviewable timeline of the last completed hand. */
export function HandHistoryDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const record = useGame((s) => s.lastHand)
  const money = useMoney()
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
          <div className="flex max-h-[60vh] min-h-0 flex-col gap-1 overflow-y-auto pt-1">
            <ObservationReview />
            <HandTimeline record={record} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
