'use client'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { useMoney } from '@/lib/useMoney'
import { cn } from '@/lib/utils'

/**
 * "Are you sure?" on leaving a table. A tournament shows session P/L and warns
 * you're forfeiting the prize; a freeroll cashes out nothing (the stack is the
 * house's). A cash table has no prize and no forfeit — standing up is the whole
 * point — so it just confirms you're walking with your chips.
 *
 * `cashOut` is what the stack is worth in Roll chips (`cashOutValue`), which is
 * the stack itself everywhere except the two venues that deal a stack bigger or
 * smaller than their buy-in. The P/L is computed from it, not from the stack:
 * subtracting the buy-in from a table stack in different chips is how this
 * dialog reported -100 to a player who was down 600 (technology#89).
 */
export function LeaveDialog({
  open,
  onOpenChange,
  buyIn,
  stack,
  cashOut,
  freeroll = false,
  daily = false,
  cash = false,
  score = false,
  onConfirm,
  onSave,
  onReview,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  buyIn: number
  stack: number
  cashOut: number
  freeroll?: boolean
  /** The Daily: free to enter, so like a freeroll there is nothing to cash out. */
  daily?: boolean
  cash?: boolean
  /** A quick game played for a score (Ten Hands, Mystery Card): the house's
   *  chips, so nothing cashes out, and leaving early ends it without a score. */
  score?: boolean
  onSave?: () => void
  onConfirm: () => void
  /** Leave, and open the session review. Absent where there is no review. */
  onReview?: () => void
}) {
  const money = useMoney()
  if (onSave)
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
  // Both deal the house's chips: no P/L to show, nothing to cash out.
  const free = freeroll || daily || score
  const converted = cashOut !== stack
  const pnl = cashOut - buyIn
  const up = pnl >= 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xs">
        <DialogHeader>
          <DialogTitle>{score ? '退出本轮？' : cash ? '离桌？' : '离开牌桌？'}</DialogTitle>
          <DialogDescription>
            {score
              ? '本轮使用的是临时筹码。打完最后一手才会记录成绩，现在离开不计分。'
              : daily
                ? '每日挑战免费参加，离桌时不带走筹码，今天的机会仍会用掉。'
                : freeroll
                  ? '免费赛只有夺冠才有奖励，现在离开将无法带走筹码。'
                  : cash
                    ? '结算离桌，桌上的筹码全部归你。'
                    : converted
                      ? '按买入比例结算筹码，并放弃本局奖金。'
                      : '结算筹码，放弃本局奖金。'}
          </DialogDescription>
        </DialogHeader>

        {!free && (
          <div className="pt-1">
            <Row label={cash ? '已买入' : '买入金额'} value={money(buyIn)} />
            <Row label={cash ? '离桌筹码' : '你的筹码'} value={money(stack)} />
            {converted && <Row label="结算筹码" value={money(cashOut)} />}
            <div className="my-3 h-px bg-foreground/10" />
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">盈亏</span>
              <span
                className={cn(
                  'text-lg font-semibold tabular-nums',
                  up ? 'text-emerald-500' : 'text-suit-red',
                )}
              >
                {up ? '+' : ''}
                {money(pnl)}
              </span>
            </div>
          </div>
        )}

        <div className="mt-2 flex gap-2">
          <button
            onClick={() => onOpenChange(false)}
            className="flex-1 rounded-2xl bg-foreground/[0.06] py-3 font-medium transition hover:bg-foreground/[0.12]"
          >
            继续游戏
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 rounded-2xl bg-primary py-3 font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
          >
            {free ? '离开' : cash ? '离桌' : '结算离桌'}
          </button>
        </div>

        {/* Standing up is the moment the session becomes a thing you can look
            back at, so the offer belongs here rather than on a screen the
            player has to find afterwards. A text action under the buttons, not
            a third button: leaving is the decision being made, and this is what
            happens next. Absent for anyone it is not for — the table is told at
            sit-down and never asks. */}
        {onReview && (
          <button
            onClick={onReview}
            className="mt-1 self-center text-sm text-muted-foreground underline underline-offset-4 transition hover:text-foreground"
          >
            {cash ? '离桌并复盘' : free ? '退出并复盘' : '结算并复盘'}
          </button>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium tabular-nums">{value}</span>
    </div>
  )
}
