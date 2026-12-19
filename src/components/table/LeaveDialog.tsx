'use client'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
export function LeaveDialog({
  open,
  onOpenChange,
  onSave,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xs">
        <DialogHeader>
          <DialogTitle>自由牌桌已暂停</DialogTitle>
          <DialogDescription>
            保存离桌后，可在俱乐部继续游戏。结束牌局会清除本桌进度。
          </DialogDescription>
        </DialogHeader>
        <button
          className="rounded-2xl bg-primary py-3 font-semibold text-primary-foreground"
          onClick={() => onOpenChange(false)}
        >
          继续游戏
        </button>
        <button className="rounded-2xl bg-foreground/[0.06] py-3 font-medium" onClick={onSave}>
          保存离桌
        </button>
        <button className="py-2 text-sm text-muted-foreground" onClick={onConfirm}>
          结束牌局
        </button>
      </DialogContent>
    </Dialog>
  )
}
