'use client'

// The Pip Rating sheet (docs/rating.md), opened from the big number on Home.
// Everyone: the rating, peak, band, how it works, and the leaderboard. Signed
// in: "Hide me from the leaderboard". Members: the graph and what is moving it.
// Free players: one quiet line to the membership.

import { pokerTerm } from '@/lib/pokerText'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Share2, Trophy } from 'lucide-react'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { ToggleRow } from '@/components/settings/ToggleRow'
import { membershipFor } from '@/config/membership'
import { trackOnce } from '@/lib/analytics'
import { devMember, devSignedIn } from '@/lib/multiplayer/client'
import {
  bandFor,
  EXPERIENCE_CAPS,
  isCapped,
  isProvisional,
  kindCosts,
  PROVISIONAL_DECISIONS,
  type RatingKind,
  ratingOf,
} from '@/lib/rating'
import { sendRating } from '@/lib/rating/rate'
import { sound } from '@/lib/sound'
import { useEntitlement } from '@/store/entitlement'
import { useProfile } from '@/store/profile'
import { useSync } from '@/store/sync'
import { BandLadder } from './BandLadder'
import { RatingHistory } from './RatingHistory'
import { ShareRating } from './ShareRating'

const KIND_LABELS: Record<RatingKind, string> = {
  'preflop-call': '翻牌前跟注',
  'preflop-fold': '翻牌前弃牌',
  'flop-call': '翻牌圈跟注',
  'flop-fold': '翻牌圈弃牌',
  'turn-call': '转牌圈跟注',
  'turn-fold': '转牌圈弃牌',
  'river-call': '河牌圈跟注',
  'river-fold': '河牌圈弃牌',
  'preflop-open': '前面都弃牌时开池',
  'preflop-shove': '短筹码全下与弃牌',
  'flop-value': '翻牌圈强牌下注',
  'turn-value': '转牌圈强牌下注',
  'river-value': '河牌圈强牌下注',
}

export function RatingSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent onClose={() => onOpenChange(false)} title="Pip 评分">
        <Body />
      </SheetContent>
    </Sheet>
  )
}

function Body() {
  // `devMember` is local development only, as on the multiplayer hub.
  const member = useEntitlement() || devMember()
  const rating = useProfile((s) => s.rating)
  const setRating = useProfile((s) => s.setRating)
  const signedIn = useSync((s) => s.status === 'signed-in') || devSignedIn()
  const ready = useSync((s) => s.ready) || devSignedIn()

  useEffect(() => trackOnce('rating-sheet-opened'), [])
  const [sharing, setSharing] = useState(false)

  const value = ratingOf(rating.core)
  const decisions = rating.core.decisions
  const provisional = isProvisional(decisions)
  const left = PROVISIONAL_DECISIONS - decisions
  const costs = kindCosts(rating.core).slice(0, 4)
  // Held under a band until enough decisions are in (EXPERIENCE_CAPS).
  const nextCap = isCapped(rating.core)
    ? EXPERIENCE_CAPS.find((c) => decisions < c.before)
    : undefined

  return (
    <div className="flex flex-col gap-5 pb-1">
      <div className="relative flex flex-col items-center pt-1 text-center">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-32"
          style={{
            background:
              'radial-gradient(45% 40% at 50% 45%, color-mix(in oklab, var(--color-pip) 22%, transparent), transparent 75%)',
          }}
        />
        <p className="relative text-6xl font-semibold tracking-tight tabular-nums">
          {value.toLocaleString('en-GB')}
        </p>
        <p className="relative mt-1 text-sm font-medium">{pokerTerm(bandFor(value))}</p>
        <p className="relative mt-1 text-sm text-muted-foreground">
          {provisional
            ? `暂定评分，再玩 ${left} 手即可正式评级。`
            : nextCap
              ? `你的表现已超过${pokerTerm(bandFor(value))}。再做 ${(nextCap.before - decisions).toLocaleString('en-GB')} 次决策可解锁${pokerTerm(bandFor(nextCap.cap + 1))}。`
              : rating.peak
                ? `最高 ${rating.peak.toLocaleString('en-GB')} · ${decisions.toLocaleString('en-GB')} 次决策`
                : `${decisions.toLocaleString('en-GB')} 次决策`}
        </p>
      </div>

      <BandLadder rating={value} provisional={provisional} />

      {/* A picture of it to send (ShareRating). Nothing to share before a
          first graded decision. */}
      {decisions > 0 && (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            sound.play('tap')
            setSharing(true)
          }}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
        >
          <Share2 className="size-4" /> 分享评分
        </button>
      )}
      <ShareRating open={sharing} onOpenChange={setSharing} />

      <div className="rounded-2xl bg-foreground/[0.03] p-4 text-sm leading-relaxed text-muted-foreground">
        Pip
        评分根据你在德州牌桌的决定计算，包括面对下注时的跟注和弃牌，以及前面都弃牌时的首次行动。系统只参考当时可见的牌，衡量你的选择与最佳选择的差距。单手输赢不会影响评分。近期表现权重更高，积累足够的决策后才能解锁高等级。
      </div>

      {member ? (
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">每日评分</h3>
          <RatingHistory points={rating.history} />
          <h3 className="mt-1 text-sm font-semibold">影响评分的因素</h3>
          {costs.length === 0 ? (
            <p className="text-sm text-muted-foreground">目前没有造成扣分的决策。</p>
          ) : (
            <ul className="flex flex-col divide-y divide-foreground/[0.06] rounded-2xl bg-foreground/[0.03]">
              {costs.map((c) => (
                <li key={c.kind} className="flex items-center justify-between px-4 py-3 text-sm">
                  <span>{KIND_LABELS[c.kind]}</span>
                  <span className="font-medium tabular-nums text-suit-red">−{c.points}</span>
                </li>
              ))}
            </ul>
          )}
          {costs.length > 0 && (
            <p className="text-xs text-muted-foreground">
              如果这些决策没有损失，预计可以增加的分数。
            </p>
          )}
        </section>
      ) : (
        <Link
          href={membershipFor('rating')}
          onClick={() => sound.play('tap')}
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          会员可查看每日评分及影响因素。
        </Link>
      )}

      {ready && signedIn && (
        <div className="rounded-2xl bg-foreground/[0.03] p-4">
          <ToggleRow
            label="在排行榜中隐藏我"
            hint="评分照常计算，仅自己可见。"
            checked={rating.hidden}
            onChange={() => {
              sound.play('tap')
              setRating({ ...rating, hidden: !rating.hidden })
              void sendRating()
            }}
          />
        </div>
      )}

      <Link
        href="/game/leaderboard"
        onClick={() => sound.play('tap')}
        className="flex min-h-12 items-center gap-3 rounded-2xl border border-foreground/10 px-4 text-sm font-medium transition hover:bg-foreground/[0.05] active:scale-[0.99]"
      >
        <Trophy className="size-4 text-muted-foreground" aria-hidden />
        <span className="flex-1">排行榜</span>
        <ChevronRight className="size-4 text-muted-foreground/70" aria-hidden />
      </Link>
      {ready && !signedIn && (
        <p className="-mt-2 text-center text-xs text-muted-foreground">
          <Link href="/game?account=new" className="underline underline-offset-4">
            注册账号加入排行榜
          </Link>
        </p>
      )}
    </div>
  )
}
