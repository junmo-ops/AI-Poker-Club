'use client'

import { MotionConfig, motion } from 'framer-motion'
import { pct } from '@/config/potOdds'
import { cn } from '@/lib/utils'
import { CALL_SHARES } from '@/lib/drills/valueRange'
import { CardLesson, type LessonCard, Prose } from './CardLesson'

/**
 * The lesson before the bet-or-check pack: three cards, one idea.
 *
 * **One idea, the river pack's from the other seat**: a bet only makes money
 * from the hands that call it, so what matters is how many of *those* you
 * beat. Every share on these cards is read off the same table the spots are
 * graded with (`CALL_SHARES` in lib/drills/valueRange.ts), so the lesson cannot
 * teach a range the pack then grades differently.
 */

/**
 * The strip that draws who calls: the calls you beat, the calls that beat you,
 * and a line at a half, which is where a value bet breaks even whatever its
 * size. Beaten first, so the green's right-hand end *is* your share.
 */
export function CallStrip({
  calls,
  callsBeaten,
  animate = true,
}: {
  calls: number
  callsBeaten: number
  animate?: boolean
}) {
  const share = calls === 0 ? 0 : callsBeaten / calls
  const segments = [
    { key: 'beaten', width: share * 100, className: 'bg-emerald-500' },
    { key: 'beats', width: (1 - share) * 100, className: 'bg-foreground/35' },
  ]
  return (
    <MotionConfig reducedMotion="user">
      <div className="w-full">
        <div className="relative pt-5">
          <div className="absolute left-1/2 top-0 flex -translate-x-1/2 flex-col items-center">
            <span className="whitespace-nowrap text-2xs font-medium text-foreground">需要 50%</span>
            <span className="mt-0.5 h-6 w-0.5 rounded-full bg-foreground" />
          </div>
          <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-foreground/[0.06]">
            {segments.map((segment, i) => (
              <motion.span
                key={segment.key}
                className={cn('h-full', segment.className, i > 0 && 'border-l border-background')}
                initial={animate ? { width: '0%' } : false}
                animate={{ width: `${segment.width}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.05 * i }}
              />
            ))}
          </div>
        </div>
        <div className="mt-1.5 flex items-baseline justify-between gap-3 text-2xs text-muted-foreground">
          <span className="font-semibold tabular-nums text-emerald-500">
            你的胜率 {pct(share)}%
          </span>
          <span className="flex items-center gap-2">
            <Swatch className="bg-emerald-500" label="你能赢的跟注牌" />
            <Swatch className="bg-foreground/35" label="能赢你的跟注牌" />
          </span>
        </div>
      </div>
    </MotionConfig>
  )
}

function Swatch({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className={cn('size-2 rounded-full', className)} />
      {label}
    </span>
  )
}

/** Card one: why the only hands that matter are the ones that call. */
function WhyCard() {
  return (
    <>
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl bg-foreground/[0.04] px-3 py-3">
          <div className="text-2xs uppercase tracking-[0.18em] text-muted-foreground">对手弃牌</div>
          <div className="mt-1 text-sm font-semibold">你赢得底池</div>
          <div className="text-2xs text-muted-foreground">通常和过牌相同</div>
        </div>
        <div className="rounded-2xl bg-emerald-500/10 px-3 py-3 ring-1 ring-emerald-500/30">
          <div className="text-2xs uppercase tracking-[0.18em] text-muted-foreground">对手跟注</div>
          <div className="mt-1 text-sm font-semibold">多争夺一笔下注</div>
          <div className="text-2xs text-muted-foreground">你领先就能多赢</div>
        </div>
      </div>
      <Prose>
        <p>河牌圈对手过牌了。你也过牌，就由牌最大的玩家赢得底池。</p>
        <p>
          下注能多赚多少，只看 <strong>愿意跟注的牌</strong>
          。你领先时，每次跟注多赢一注，落后则多输一注。
        </p>
      </Prose>
    </>
  )
}

/** Card two: who calls, and how the size changes it. */
function WhoCard() {
  const sizes = [
    { label: '半池', band: CALL_SHARES[0] },
    { label: '三分之二池', band: CALL_SHARES[1] },
    { label: '满池', band: CALL_SHARES[2] },
  ]
  return (
    <>
      <div className="space-y-2">
        {sizes.map((size, i) => {
          const mid = (size.band.tight + size.band.loose) / 2
          return (
            <div key={size.label} className="flex items-center gap-3">
              <span className="w-24 shrink-0 text-2xs text-muted-foreground">{size.label}</span>
              <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-foreground/[0.08]">
                <motion.span
                  className="absolute inset-y-0 left-0 rounded-full bg-foreground/40"
                  initial={{ width: '0%' }}
                  animate={{ width: `${mid * 100}%` }}
                  transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.08 * i }}
                />
              </div>
              <span className="w-20 shrink-0 text-right text-2xs tabular-nums text-muted-foreground">
                {Math.round(size.band.tight * 100)}–{Math.round(size.band.loose * 100)}%
              </span>
            </div>
          )
        })}
      </div>
      <Prose>
        <p>
          对手通常会用 <strong>较强的成牌</strong>
          跟注，比如用底牌凑成的一对或更大牌型。弱牌很少跟注。
        </p>
        <p>下注越大，对手跟注的范围就越窄。上面是常客们面对不同下注额的表现。</p>
      </Prose>
    </>
  )
}

/** The worked example for card three. Counts, so the strip is exact. */
const EXAMPLE = { calls: 40, callsBeaten: 26 }

/** Card three: the line that never moves. */
function LineCard() {
  return (
    <>
      <CallStrip {...EXAMPLE} />
      <Prose>
        <p>
          假设有 {EXAMPLE.calls} 手牌会跟注，你能赢其中 {EXAMPLE.callsBeaten} 手，胜率就是{' '}
          {pct(EXAMPLE.callsBeaten / EXAMPLE.calls)}%。超过一半，长期来看跟注会让你多赚。应该下注。
        </p>
        <p>
          <strong>分界线始终是 50%。</strong>{' '}
          河牌跟注要看赔率，价值下注则看会跟注的牌中有多少弱于你。下注额会影响哪些牌愿意跟注。
        </p>
      </Prose>
    </>
  )
}

const CARDS: readonly LessonCard[] = [
  { title: '谁会付钱', body: WhyCard },
  { title: '哪些牌会跟注', body: WhoCard },
  { title: '超过一半', body: LineCard },
]

export function BetLesson({ onDone }: { onDone: () => void }) {
  return <CardLesson name="下注还是过牌" cards={CARDS} onDone={onDone} />
}
