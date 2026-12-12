'use client'

import type { BackupSummary } from '@/lib/backup'
import { useMoney } from '@/lib/useMoney'

/**
 * The "replace your profile?" confirm card. Shared by every restore path — file,
 * pasted code, scanned QR — so the warning and framing are always identical.
 */
export function RestoreConfirm({
  summary,
  onCancel,
  onConfirm,
}: {
  summary: BackupSummary
  onCancel: () => void
  onConfirm: () => void
}) {
  const money = useMoney()
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-foreground/[0.04] p-4">
      <p className="text-sm">
        将本机资料替换为 <span className="font-medium">{summary.name}</span> — {money(summary.roll)}{' '}
        筹码， {summary.chipsEarned} 枚徽章？
      </p>
      <p className="text-xs text-muted-foreground">此操作将覆盖本机的全部游戏进度。</p>
      <div className="flex gap-2">
        <button
          onClick={onCancel}
          className="min-h-11 flex-1 rounded-xl bg-foreground/[0.06] py-3 text-sm font-medium transition hover:bg-foreground/[0.12]"
        >
          取消
        </button>
        <button
          onClick={onConfirm}
          className="min-h-11 flex-1 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
        >
          恢复
        </button>
      </div>
    </div>
  )
}
