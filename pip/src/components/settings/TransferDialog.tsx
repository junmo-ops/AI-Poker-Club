'use client'

// Moving a profile between devices without an account: a code, a QR or a file,
// in either direction. Its own dialog over Settings, for the same reason the
// account forms got one — these are real tasks, and inline they turned Settings
// into a wall of buttons.
//
// The QR used to be a dialog of its own nested inside Settings. It's a view in
// here now instead: this dialog has the room, and stacking a third surface over
// two others is worse than swapping the body of the one you're already in.

import { useRef, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { QrCode } from '@/components/QrCode'
import { RestoreConfirm } from '@/components/settings/RestoreConfirm'
import { applyBackup, exportProfile, type ParsedBackup, readBackup } from '@/lib/backup'
import { decodeCode, profileCode, profileQrUrl } from '@/lib/transfer'
import { sound } from '@/lib/sound'
import { useCopied } from '@/lib/useCopied'

type View = 'menu' | 'qr' | 'paste'

// Touch-first sizing, same reasoning as AccountDialog: buttons clear 44px and
// a quiet link still gets a real tap target.
const secondaryButton =
  'min-h-11 flex-1 rounded-xl bg-foreground/[0.06] py-3 text-sm font-medium transition hover:bg-foreground/[0.12]'
const textLink =
  'flex min-h-11 w-full items-center justify-center text-xs text-muted-foreground/70 underline-offset-2 transition hover:text-foreground hover:underline'

export function TransferDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [view, setView] = useState<View>('menu')
  const [pending, setPending] = useState<ParsedBackup | null>(null)
  const [copied, copy] = useCopied()
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const [pasteText, setPasteText] = useState('')

  // No `copied` reset here any more: it clears itself after a couple of
  // seconds, so coming back to the menu inside that window and still seeing
  // the tick is accurate rather than stale.
  const backToMenu = () => {
    sound.play('tap')
    setView('menu')
    setPending(null)
    setPasteText('')
  }

  const copyCode = async () => {
    sound.play('tap')
    const code = await profileCode()
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      copy()
    } catch {
      // Clipboard blocked (rare, non-secure context) — the QR and file still work.
    }
  }

  const showQr = async () => {
    sound.play('tap')
    setView('qr')
    setQrUrl(await profileQrUrl(location.origin))
  }

  const restoring = pending?.ok === true
  const title = restoring
    ? '导入这份资料？'
    : view === 'qr'
      ? '扫码迁移'
      : view === 'paste'
        ? '粘贴迁移码'
        : '手动迁移'
  const description = restoring
    ? '请先核对，确认后会覆盖本机资料。'
    : view === 'qr'
      ? '用手机扫码，迁移筹码、徽章和外观。'
      : view === 'paste'
        ? '粘贴从另一台设备复制的迁移码。'
        : '手动迁移进度，无需注册。'

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) backToMenu()
        onOpenChange(o)
      }}
    >
      <DialogContent className="sm:max-w-xs">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2 pt-1">
          {restoring && pending?.ok && (
            <RestoreConfirm
              summary={pending.summary}
              onCancel={backToMenu}
              onConfirm={() => {
                sound.play('call')
                applyBackup(pending.envelope)
              }}
            />
          )}

          {!restoring && view === 'menu' && (
            <>
              {/* Split by direction. Mixed together, "open a file" and "save a
                  file" are near-identical names doing opposite jobs. */}
              <p className="text-xs text-muted-foreground/70">导出进度</p>
              <div className="flex gap-2">
                <button onClick={copyCode} className={secondaryButton}>
                  {copied ? '已复制 ✓' : '复制迁移码'}
                </button>
                <button onClick={showQr} className={secondaryButton}>
                  显示二维码
                </button>
                <button
                  onClick={() => {
                    sound.play('tap')
                    exportProfile()
                  }}
                  className={secondaryButton}
                >
                  保存文件
                </button>
              </div>

              <p className="mt-2 text-xs text-muted-foreground/70">导入进度</p>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    sound.play('tap')
                    setView('paste')
                  }}
                  className={secondaryButton}
                >
                  粘贴迁移码
                </button>
                <button
                  onClick={() => {
                    sound.play('tap')
                    fileInput.current?.click()
                  }}
                  className={secondaryButton}
                >
                  打开文件
                </button>
              </div>
            </>
          )}

          {!restoring && view === 'qr' && (
            <>
              {qrUrl ? <QrCode value={qrUrl} /> : null}
              <p className="text-center text-xs text-muted-foreground">
                详细统计只保留在本机。完整迁移请使用迁移码。
              </p>
            </>
          )}

          {!restoring && view === 'paste' && (
            <>
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="在此粘贴 Pip 迁移码"
                rows={4}
                aria-label="Pip 迁移码"
                className="w-full resize-none rounded-xl bg-foreground/[0.04] p-3 text-base outline-none ring-primary/40 focus:ring-2"
              />
              <button
                onClick={async () => {
                  sound.play('tap')
                  setPending(await decodeCode(pasteText))
                }}
                disabled={!pasteText.trim()}
                className="min-h-11 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-40"
              >
                用迁移码恢复
              </button>
            </>
          )}

          {pending && !pending.ok && (
            <p className="text-xs leading-relaxed text-suit-red">{pending.error}</p>
          )}

          {!restoring && view !== 'menu' && (
            <button onClick={backToMenu} className={textLink}>
              返回
            </button>
          )}

          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) setPending(await readBackup(file))
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
