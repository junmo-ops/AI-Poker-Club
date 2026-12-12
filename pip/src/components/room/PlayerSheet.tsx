'use client'

// What you can do about another person at a private table: see their camera
// big, mute or hide them for yourself, report them, block them, and, for the
// host, remove them.
//
// Muting and hiding are yours alone and nothing is sent. A report goes to us
// with the room and both accounts. A block stops camera and voice between the
// two of you for good, and keeps them out of rooms you host.

import { bandFor } from '@/lib/rating'
import { Flair } from '@/components/Flair'
import { useState } from 'react'
import { Ban, Eye, EyeOff, Flag, Mic, MicOff, UserX, Video } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { ReportReason } from '@/lib/multiplayer/protocol'
import type { SeatView } from '@/lib/multiplayer/view'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { useMedia } from '@/store/media'
import { useRoom } from '@/store/room'

const REASONS: { id: ReportReason; label: string }[] = [
  { id: 'abuse', label: '辱骂或骚扰' },
  { id: 'camera', label: '视频内容不当' },
  { id: 'cheating', label: '作弊或垃圾信息' },
  { id: 'other', label: '其他问题' },
]

type Step = 'menu' | 'report' | 'reported' | 'block' | 'blocked'

export function PlayerSheet({
  seat,
  onClose,
  isHost,
  blocked,
  cameraOn,
  micOn,
  onShowCamera,
  removeNote,
}: {
  /** Null: closed. */
  seat: SeatView | null
  onClose: () => void
  isHost: boolean
  blocked: boolean
  cameraOn: boolean
  micOn: boolean
  onShowCamera: () => void
  /** What removing means here: before the deal, or mid-game. */
  removeNote: string
}) {
  // Each time the sheet opens on somebody it starts at the menu, by keying the
  // body on the seat rather than resetting state in an effect.
  return (
    <Dialog open={seat !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        {seat && (
          <Body
            key={seat.id}
            seat={seat}
            onClose={onClose}
            isHost={isHost}
            blocked={blocked}
            cameraOn={cameraOn}
            micOn={micOn}
            onShowCamera={onShowCamera}
            removeNote={removeNote}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function Body({
  seat,
  onClose,
  isHost,
  blocked,
  cameraOn,
  micOn,
  onShowCamera,
  removeNote,
}: {
  seat: SeatView
  onClose: () => void
  isHost: boolean
  blocked: boolean
  cameraOn: boolean
  micOn: boolean
  onShowCamera: () => void
  removeNote: string
}) {
  const [step, setStep] = useState<Step>('menu')
  const muted = useMedia((s) => Boolean(s.muted[seat.id]))
  const hidden = useMedia((s) => Boolean(s.hidden[seat.id]))
  const toggleMute = useMedia((s) => s.toggleMute)
  const toggleHidden = useMedia((s) => s.toggleHidden)
  const report = useRoom((s) => s.report)
  const block = useRoom((s) => s.block)
  const kick = useRoom((s) => s.kick)

  if (step === 'report') {
    return (
      <>
        <DialogHeader>
          <DialogTitle>举报 {seat.name}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          {REASONS.map((r) => (
            <Action
              key={r.id}
              onClick={() => {
                sound.play('tap')
                report(seat.id, r.id)
                setStep('reported')
              }}
            >
              {r.label}
            </Action>
          ))}
        </div>
      </>
    )
  }

  if (step === 'reported' || step === 'blocked') {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{step === 'reported' ? '感谢反馈' : '已屏蔽'}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {step === 'reported'
            ? `我们会核查。你也可以屏蔽${seat.name}，不再接收对方的视频和语音。`
            : `你与${seat.name}无法再看到或听到彼此，对方也不能加入你的房间。`}
        </p>
        <div className="mt-2 flex flex-col gap-2">
          {step === 'reported' && !blocked && (
            <Action tone="danger" onClick={() => setStep('block')}>
              <Ban className="size-4" /> 屏蔽 {seat.name}
            </Action>
          )}
          <Action onClick={onClose}>完成</Action>
        </div>
      </>
    )
  }

  if (step === 'block') {
    return (
      <>
        <DialogHeader>
          <DialogTitle>屏蔽 {seat.name}?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          此后任何牌桌都将关闭双方的语音和视频，对方也不能加入你的房间。系统不会通知对方。
        </p>
        <div className="mt-2 flex gap-2">
          <Action onClick={() => setStep('menu')}>取消</Action>
          <Action
            tone="danger"
            onClick={() => {
              sound.play('tap')
              block(seat.id)
              setStep('blocked')
            }}
          >
            屏蔽
          </Action>
        </div>
      </>
    )
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          {seat.name}
          <Flair id={seat.flair} size={18} />
        </DialogTitle>
        {seat.rating !== undefined && (
          <p className="text-sm text-muted-foreground">
            Pip 评分{' '}
            <span className="font-semibold text-foreground tabular-nums">
              {seat.rating.toLocaleString('en-GB')}
            </span>
            {' · '}
            {bandFor(seat.rating)}
          </p>
        )}
      </DialogHeader>
      <div className="flex flex-col gap-2">
        {cameraOn && !hidden && !blocked && (
          <Action
            onClick={() => {
              onShowCamera()
              onClose()
            }}
          >
            <Video className="size-4" /> 显示摄像头
          </Action>
        )}
        {!blocked && (
          <>
            <Action
              onClick={() => {
                sound.play('tap')
                toggleMute(seat.id)
              }}
              disabled={!micOn && !muted}
            >
              {muted ? <Mic className="size-4" /> : <MicOff className="size-4" />}
              {muted ? '取消静音' : '静音'}
            </Action>
            <Action
              onClick={() => {
                sound.play('tap')
                toggleHidden(seat.id)
              }}
              disabled={!cameraOn && !hidden}
            >
              {hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
              {hidden ? '显示对方视频' : '隐藏对方视频'}
            </Action>
          </>
        )}
        <Action
          onClick={() => {
            sound.play('tap')
            setStep('report')
          }}
        >
          <Flag className="size-4" /> 举报
        </Action>
        {blocked ? (
          <p className="py-1 text-center text-sm text-muted-foreground">已屏蔽对方。</p>
        ) : (
          <Action tone="danger" onClick={() => setStep('block')}>
            <Ban className="size-4" /> 屏蔽
          </Action>
        )}
        {isHost && (
          <>
            <Action
              tone="danger"
              onClick={() => {
                sound.play('tap')
                kick(seat.id)
                onClose()
              }}
            >
              <UserX className="size-4" /> 移出牌桌
            </Action>
            <p className="text-center text-2xs text-muted-foreground">{removeNote}</p>
          </>
        )}
      </div>
    </>
  )
}

function Action({
  onClick,
  children,
  tone = 'default',
  disabled = false,
}: {
  onClick: () => void
  children: React.ReactNode
  tone?: 'default' | 'danger'
  disabled?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex flex-1 items-center justify-center gap-2 rounded-2xl bg-foreground/[0.08] py-3 font-semibold transition hover:bg-foreground/[0.14] disabled:opacity-35',
        tone === 'danger' && 'text-suit-red',
      )}
    >
      {children}
    </button>
  )
}
